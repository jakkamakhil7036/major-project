"""Centralized asynchronous MongoDB connection manager using PyMongo Async API."""

import time
from typing import Any

from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.core.config import get_settings
from app.models.mongodb import ensure_collections_and_indexes


class MongoDBManager:
    """Manages the async MongoDB client lifecycle, database handle, and health checks."""

    def __init__(self) -> None:
        self.client: AsyncMongoClient | None = None
        self.database_name: str = get_settings().mongodb_database

    def build_client(
        self,
        mongodb_url: str | None = None,
        connect_timeout_ms: int | None = None,
        server_selection_timeout_ms: int | None = None,
    ) -> AsyncMongoClient:
        """Create an AsyncMongoClient compatible with local MongoDB and Atlas."""
        settings = get_settings()
        url = mongodb_url or settings.mongodb_url
        return AsyncMongoClient(
            url,
            connectTimeoutMS=connect_timeout_ms or settings.mongodb_connect_timeout_ms,
            serverSelectionTimeoutMS=(
                server_selection_timeout_ms or settings.mongodb_server_selection_timeout_ms
            ),
            tz_aware=True,
        )

    async def connect(
        self,
        mongodb_url: str | None = None,
        database_name: str | None = None,
        init_indexes: bool = True,
    ) -> AsyncDatabase:
        """Initialize the shared AsyncMongoClient and optionally ensure indexes."""
        settings = get_settings()
        self.database_name = database_name or settings.mongodb_database
        if self.client is None:
            self.client = self.build_client(mongodb_url=mongodb_url)

        db = self.get_database()
        if init_indexes:
            try:
                await ensure_collections_and_indexes(db)
            except PyMongoError:
                # Startup remains resilient if MongoDB is temporarily offline;
                # `/api/v1/health` reports unreachable without crashing the app.
                pass
        return db

    async def disconnect(self) -> None:
        """Close the AsyncMongoClient cleanly on application shutdown."""
        if self.client is not None:
            await self.client.aclose()
            self.client = None

    def get_database(self, database_name: str | None = None) -> AsyncDatabase:
        """Return the active AsyncDatabase instance, lazily constructing the client if needed."""
        if self.client is None:
            self.client = self.build_client()
        target_name = database_name or self.database_name
        return self.client[target_name]

    async def check_health(
        self,
        client: AsyncMongoClient | None = None,
        database_name: str | None = None,
    ) -> dict[str, Any]:
        """
        Execute a `ping` command against MongoDB and return safe diagnostics.

        Never exposes the connection URI or credentials.
        """
        target_db_name = database_name or self.database_name
        owns_client = False
        target_client = client or self.client

        if target_client is None:
            target_client = self.build_client()
            owns_client = True

        start = time.perf_counter()
        try:
            db = target_client[target_db_name]
            await db.command("ping")
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            return {
                "status": "connected",
                "dialect": "mongodb",
                "database_name": target_db_name,
                "latency_ms": latency_ms,
                "detail": "MongoDB responded to ping command.",
            }
        except (PyMongoError, OSError, TimeoutError) as exc:
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            return {
                "status": "unreachable",
                "dialect": "mongodb",
                "database_name": target_db_name,
                "latency_ms": latency_ms,
                "detail": f"MongoDB unavailable ({type(exc).__name__}).",
            }
        finally:
            if owns_client:
                await target_client.aclose()


db_manager = MongoDBManager()


def get_database() -> AsyncDatabase:
    """FastAPI dependency returning the configured AsyncDatabase instance."""
    return db_manager.get_database()


async def check_database_health(
    client: AsyncMongoClient | None = None,
    database_name: str | None = None,
) -> dict[str, Any]:
    """Convenience wrapper delegating to `db_manager.check_health`."""
    return await db_manager.check_health(client=client, database_name=database_name)
