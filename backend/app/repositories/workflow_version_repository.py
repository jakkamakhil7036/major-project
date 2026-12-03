"""Async repository for the `workflow_versions` collection."""

from typing import Any

from app.models.mongodb import Collections, utc_now
from app.repositories.base import BaseRepository
from app.schemas.workflow_ir import WorkflowIR


class WorkflowVersionRepository(BaseRepository):
    """Handles immutable Workflow IR version snapshots per workflow."""

    collection_name = Collections.WORKFLOW_VERSIONS

    async def create_version(
        self,
        workflow_id: str,
        version_number: int,
        workflow_data: WorkflowIR | dict[str, Any],
    ) -> dict[str, Any]:
        """Validate Workflow IR and persist an immutable version document."""
        ir = (
            workflow_data
            if isinstance(workflow_data, WorkflowIR)
            else WorkflowIR.model_validate(workflow_data)
        )
        payload = {
            "workflow_id": self._oid(workflow_id),
            "version_number": version_number,
            "workflow_data": ir.model_dump(by_alias=True),
            "created_at": utc_now(),
        }
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return self._serialize(created)  # type: ignore[return-value]

    async def get_by_id(self, version_id: str) -> dict[str, Any] | None:
        """Fetch a version document by ObjectId string."""
        doc = await self.collection.find_one({"_id": self._oid(version_id)})
        return self._serialize(doc)

    async def get_by_workflow_and_version(
        self,
        workflow_id: str,
        version_number: int,
    ) -> dict[str, Any] | None:
        """Fetch a specific version snapshot using the compound `(workflow_id, version_number)` key."""
        doc = await self.collection.find_one(
            {
                "workflow_id": self._oid(workflow_id),
                "version_number": version_number,
            }
        )
        return self._serialize(doc)

    async def list_by_workflow(self, workflow_id: str, limit: int = 100) -> list[dict[str, Any]]:
        """List versions for a workflow ordered newest first."""
        cursor = (
            self.collection.find({"workflow_id": self._oid(workflow_id)})
            .sort("version_number", -1)
            .limit(limit)
        )
        return [self._serialize(doc) for doc in await cursor.to_list(length=limit)]  # type: ignore[misc]
