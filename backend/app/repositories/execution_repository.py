"""Async repository for `executions` and `execution_events` collections."""

from typing import Any

from app.models.mongodb import Collections, utc_now
from app.repositories.base import BaseRepository


class ExecutionRepository(BaseRepository):
    """Handles persistence scaffolding for future workflow executions and event logs."""

    collection_name = Collections.EXECUTIONS

    async def create_execution(
        self,
        workflow_id: str,
        status: str = "pending",
        result: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Insert a workflow execution record."""
        payload = {
            "workflow_id": self._oid(workflow_id),
            "status": status,
            "started_at": utc_now(),
            "completed_at": None,
            "result": result,
        }
        res = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": res.inserted_id})
        return self._serialize(created)  # type: ignore[return-value]

    async def get_execution(self, execution_id: str) -> dict[str, Any] | None:
        """Fetch an execution document by ObjectId string."""
        doc = await self.collection.find_one({"_id": self._oid(execution_id)})
        return self._serialize(doc)

    async def append_event(
        self,
        execution_id: str,
        event_type: str,
        message: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Insert a separate execution event document (avoiding unbounded arrays)."""
        events_col = self.db[Collections.EXECUTION_EVENTS]
        payload = {
            "execution_id": self._oid(execution_id),
            "event_type": event_type,
            "message": message,
            "timestamp": utc_now(),
            "metadata": metadata or {},
        }
        res = await events_col.insert_one(payload)
        created = await events_col.find_one({"_id": res.inserted_id})
        return self._serialize(created)  # type: ignore[return-value]

    async def list_events(self, execution_id: str, limit: int = 200) -> list[dict[str, Any]]:
        """List events for an execution ordered chronologically."""
        events_col = self.db[Collections.EXECUTION_EVENTS]
        cursor = (
            events_col.find({"execution_id": self._oid(execution_id)})
            .sort("timestamp", 1)
            .limit(limit)
        )
        return [self._serialize(doc) for doc in await cursor.to_list(length=limit)]  # type: ignore[misc]
