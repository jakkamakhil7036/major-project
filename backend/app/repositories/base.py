"""Shared async MongoDB repository base helpers."""

from typing import Any

from pymongo.asynchronous.collection import AsyncCollection
from pymongo.asynchronous.database import AsyncDatabase

from app.models.mongodb import serialize_mongo_doc, to_object_id


class BaseRepository:
    """Common utilities for async PyMongo repositories."""

    collection_name: str = ""

    def __init__(self, db: AsyncDatabase) -> None:
        self.db = db

    @property
    def collection(self) -> AsyncCollection:
        """Return the underlying async PyMongo collection."""
        return self.db[self.collection_name]

    @staticmethod
    def _oid(value: str) -> Any:
        return to_object_id(value)

    @staticmethod
    def _serialize(doc: dict[str, Any] | None) -> dict[str, Any] | None:
        return serialize_mongo_doc(doc)
