"""Async repository for the `projects` collection."""

from typing import Any

from app.models.mongodb import Collections, utc_now
from app.repositories.base import BaseRepository


class ProjectRepository(BaseRepository):
    """Handles persistence operations for user projects."""

    collection_name = Collections.PROJECTS

    async def create(
        self,
        user_id: str,
        name: str,
        description: str = "",
    ) -> dict[str, Any]:
        """Insert a project referencing an owner `user_id` ObjectId."""
        now = utc_now()
        payload = {
            "user_id": self._oid(user_id),
            "name": name.strip(),
            "description": description,
            "created_at": now,
            "updated_at": now,
        }
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return self._serialize(created)  # type: ignore[return-value]

    async def get_by_id(self, project_id: str) -> dict[str, Any] | None:
        """Fetch a project document by ObjectId string."""
        doc = await self.collection.find_one({"_id": self._oid(project_id)})
        return self._serialize(doc)

    async def list_by_user(self, user_id: str, limit: int = 100) -> list[dict[str, Any]]:
        """List projects belonging to a user ordered by most recently updated."""
        cursor = (
            self.collection.find({"user_id": self._oid(user_id)})
            .sort("updated_at", -1)
            .limit(limit)
        )
        return [self._serialize(doc) for doc in await cursor.to_list(length=limit)]  # type: ignore[misc]

    async def update(
        self,
        project_id: str,
        name: str | None = None,
        description: str | None = None,
    ) -> dict[str, Any] | None:
        """Update project name or description and refresh `updated_at`."""
        updates: dict[str, Any] = {"updated_at": utc_now()}
        if name is not None:
            updates["name"] = name.strip()
        if description is not None:
            updates["description"] = description

        await self.collection.update_one(
            {"_id": self._oid(project_id)},
            {"$set": updates},
        )
        return await self.get_by_id(project_id)

    async def delete_by_id(self, project_id: str) -> bool:
        """Delete a project document by ObjectId string."""
        res = await self.collection.delete_one({"_id": self._oid(project_id)})
        return res.deleted_count == 1
