"""Async repository for the `workflows` collection."""

from typing import Any

from app.models.mongodb import Collections, utc_now
from app.repositories.base import BaseRepository
from app.schemas.workflow_ir import WorkflowIR


class WorkflowRepository(BaseRepository):
    """Handles persistence of workflows with Pydantic-validated Workflow IR documents."""

    collection_name = Collections.WORKFLOWS

    @staticmethod
    def _validate_ir_payload(workflow_data: WorkflowIR | dict[str, Any]) -> tuple[str, dict[str, Any]]:
        ir = (
            workflow_data
            if isinstance(workflow_data, WorkflowIR)
            else WorkflowIR.model_validate(workflow_data)
        )
        return ir.schema_version, ir.model_dump(by_alias=True)

    async def create(
        self,
        project_id: str,
        name: str,
        workflow_data: WorkflowIR | dict[str, Any],
        description: str = "",
    ) -> dict[str, Any]:
        """Validate Workflow IR via Pydantic and persist a workflow document."""
        schema_version, ir_dict = self._validate_ir_payload(workflow_data)
        now = utc_now()
        payload = {
            "project_id": self._oid(project_id),
            "name": name.strip(),
            "description": description,
            "schema_version": schema_version,
            "workflow_data": ir_dict,
            "created_at": now,
            "updated_at": now,
        }
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return self._serialize(created)  # type: ignore[return-value]

    async def get_by_id(self, workflow_id: str) -> dict[str, Any] | None:
        """Fetch a workflow document by ObjectId string."""
        doc = await self.collection.find_one({"_id": self._oid(workflow_id)})
        return self._serialize(doc)

    async def list_by_project(self, project_id: str, limit: int = 100) -> list[dict[str, Any]]:
        """List workflows under a project ordered by most recently updated."""
        cursor = (
            self.collection.find({"project_id": self._oid(project_id)})
            .sort("updated_at", -1)
            .limit(limit)
        )
        return [self._serialize(doc) for doc in await cursor.to_list(length=limit)]  # type: ignore[misc]

    async def update_workflow_data(
        self,
        workflow_id: str,
        workflow_data: WorkflowIR | dict[str, Any],
        name: str | None = None,
        description: str | None = None,
    ) -> dict[str, Any] | None:
        """Validate updated Workflow IR and update the workflow document."""
        schema_version, ir_dict = self._validate_ir_payload(workflow_data)
        updates: dict[str, Any] = {
            "schema_version": schema_version,
            "workflow_data": ir_dict,
            "updated_at": utc_now(),
        }
        if name is not None:
            updates["name"] = name.strip()
        if description is not None:
            updates["description"] = description

        await self.collection.update_one(
            {"_id": self._oid(workflow_id)},
            {"$set": updates},
        )
        return await self.get_by_id(workflow_id)

    async def delete_by_id(self, workflow_id: str) -> bool:
        """Delete a workflow document by ObjectId string."""
        res = await self.collection.delete_one({"_id": self._oid(workflow_id)})
        return res.deleted_count == 1
