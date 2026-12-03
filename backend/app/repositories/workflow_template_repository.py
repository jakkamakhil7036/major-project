"""Async repository for the `workflow_templates` collection."""

from typing import Any

from app.models.mongodb import Collections, utc_now
from app.repositories.base import BaseRepository
from app.schemas.workflow_ir import WorkflowIR


class WorkflowTemplateRepository(BaseRepository):
    """Handles persistence of reusable starter workflow templates."""

    collection_name = Collections.WORKFLOW_TEMPLATES

    async def create_template(
        self,
        name: str,
        description: str,
        category: str,
        workflow_data: WorkflowIR | dict[str, Any],
    ) -> dict[str, Any]:
        """Validate template Workflow IR and persist it."""
        ir = (
            workflow_data
            if isinstance(workflow_data, WorkflowIR)
            else WorkflowIR.model_validate(workflow_data)
        )
        payload = {
            "name": name.strip(),
            "description": description,
            "category": category.strip(),
            "workflow_data": ir.model_dump(by_alias=True),
            "created_at": utc_now(),
        }
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return self._serialize(created)  # type: ignore[return-value]

    async def get_by_id(self, template_id: str) -> dict[str, Any] | None:
        """Fetch a workflow template by ObjectId string."""
        doc = await self.collection.find_one({"_id": self._oid(template_id)})
        return self._serialize(doc)

    async def list_templates(
        self,
        category: str | None = None,
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        """List templates optionally filtered by category."""
        query = {"category": category.strip()} if category else {}
        cursor = self.collection.find(query).sort("created_at", -1).limit(limit)
        return [self._serialize(doc) for doc in await cursor.to_list(length=limit)]  # type: ignore[misc]
