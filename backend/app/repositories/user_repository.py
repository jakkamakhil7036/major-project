"""Async repository for the `users` collection."""

from typing import Any

from app.models.mongodb import Collections, utc_now
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository):
    """Handles persistence operations for ADK Studio user records."""

    collection_name = Collections.USERS

    async def create(
        self,
        email: str,
        password_hash: str,
        full_name: str,
    ) -> dict[str, Any]:
        """Insert a user document (enforcing unique email via index) and return serialized record."""
        now = utc_now()
        payload = {
            "email": email.strip().lower(),
            "password_hash": password_hash,
            "full_name": full_name.strip(),
            "created_at": now,
            "updated_at": now,
        }
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return self._serialize(created)  # type: ignore[return-value]

    async def get_by_id(self, user_id: str) -> dict[str, Any] | None:
        """Fetch a user document by ObjectId string."""
        doc = await self.collection.find_one({"_id": self._oid(user_id)})
        return self._serialize(doc)

    async def get_by_email(self, email: str) -> dict[str, Any] | None:
        """Fetch a user document by normalized email address."""
        doc = await self.collection.find_one({"email": email.strip().lower()})
        return self._serialize(doc)

    async def delete_by_id(self, user_id: str) -> bool:
        """Delete a user document by ObjectId string."""
        res = await self.collection.delete_one({"_id": self._oid(user_id)})
        return res.deleted_count == 1
