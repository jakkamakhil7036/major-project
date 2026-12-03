"""MongoDB collection definitions, ObjectId helpers, and index initialization."""

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from bson.errors import InvalidId
from pydantic import BaseModel, ConfigDict, Field
from pymongo import ASCENDING, IndexModel
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import CollectionInvalid


class Collections:
    """Canonical MongoDB collection names for ADK Studio."""

    USERS = "users"
    PROJECTS = "projects"
    WORKFLOWS = "workflows"
    WORKFLOW_VERSIONS = "workflow_versions"
    EXECUTIONS = "executions"
    EXECUTION_EVENTS = "execution_events"
    WORKFLOW_TEMPLATES = "workflow_templates"

    ALL = (
        USERS,
        PROJECTS,
        WORKFLOWS,
        WORKFLOW_VERSIONS,
        EXECUTIONS,
        EXECUTION_EVENTS,
        WORKFLOW_TEMPLATES,
    )


def utc_now() -> datetime:
    """Return a timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


def to_object_id(value: str | ObjectId) -> ObjectId:
    """Convert a string or ObjectId into a valid BSON ObjectId."""
    if isinstance(value, ObjectId):
        return value
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError) as exc:
        raise ValueError(f"Invalid MongoDB ObjectId: '{value}'.") from exc


def serialize_value(value: Any) -> Any:
    """Recursively convert BSON ObjectId values to strings for JSON serialization."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, list):
        return [serialize_value(item) for item in value]
    if isinstance(value, dict):
        return {k: serialize_value(v) for k, v in value.items()}
    return value


def serialize_mongo_doc(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    """Convert a MongoDB document's `_id` and nested ObjectIds to string fields."""
    if doc is None:
        return None
    serialized = serialize_value(doc)
    if "_id" in serialized:
        serialized["id"] = str(serialized.pop("_id"))
    return serialized


class MongoDocumentModel(BaseModel):
    """Base Pydantic schema for serialized MongoDB documents."""

    model_config = ConfigDict(populate_by_name=True, arbitrary_types_allowed=True)

    id: str = Field(..., description="String representation of MongoDB ObjectId")


class UserDocument(MongoDocumentModel):
    """Serialized document model for the `users` collection."""

    email: str
    password_hash: str
    full_name: str
    created_at: datetime
    updated_at: datetime


class ProjectDocument(MongoDocumentModel):
    """Serialized document model for the `projects` collection."""

    user_id: str
    name: str
    description: str = ""
    created_at: datetime
    updated_at: datetime


class WorkflowDocument(MongoDocumentModel):
    """Serialized document model for the `workflows` collection."""

    project_id: str
    name: str
    description: str = ""
    schema_version: str = "1.0.0"
    workflow_data: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class WorkflowVersionDocument(MongoDocumentModel):
    """Serialized document model for the `workflow_versions` collection."""

    workflow_id: str
    version_number: int
    workflow_data: dict[str, Any]
    created_at: datetime


class ExecutionDocument(MongoDocumentModel):
    """Serialized document model for the `executions` collection."""

    workflow_id: str
    status: str
    started_at: datetime | None = None
    completed_at: datetime | None = None
    result: dict[str, Any] | None = None


class ExecutionEventDocument(MongoDocumentModel):
    """Serialized document model for the `execution_events` collection."""

    execution_id: str
    event_type: str
    message: str
    timestamp: datetime
    metadata: dict[str, Any] = Field(default_factory=dict)


class WorkflowTemplateDocument(MongoDocumentModel):
    """Serialized document model for the `workflow_templates` collection."""

    name: str
    description: str
    category: str
    workflow_data: dict[str, Any]
    created_at: datetime


async def ensure_collections_and_indexes(db: AsyncDatabase) -> list[str]:
    """
    Create ADK Studio collections (if missing) and ensure required indexes exist.

    Safe to call repeatedly at startup and in isolated test databases.
    """
    existing = set(await db.list_collection_names())
    for collection_name in Collections.ALL:
        if collection_name not in existing:
            try:
                await db.create_collection(collection_name)
            except CollectionInvalid:
                pass

    await db[Collections.USERS].create_indexes(
        [
            IndexModel([("email", ASCENDING)], unique=True, name="uq_users_email"),
        ]
    )
    await db[Collections.PROJECTS].create_indexes(
        [
            IndexModel([("user_id", ASCENDING)], name="idx_projects_user_id"),
        ]
    )
    await db[Collections.WORKFLOWS].create_indexes(
        [
            IndexModel([("project_id", ASCENDING)], name="idx_workflows_project_id"),
        ]
    )
    await db[Collections.WORKFLOW_VERSIONS].create_indexes(
        [
            IndexModel(
                [("workflow_id", ASCENDING), ("version_number", ASCENDING)],
                unique=True,
                name="uq_workflow_version",
            ),
        ]
    )
    await db[Collections.EXECUTIONS].create_indexes(
        [
            IndexModel([("workflow_id", ASCENDING)], name="idx_executions_workflow_id"),
        ]
    )
    await db[Collections.EXECUTION_EVENTS].create_indexes(
        [
            IndexModel(
                [("execution_id", ASCENDING), ("timestamp", ASCENDING)],
                name="idx_execution_events_exec_ts",
            ),
        ]
    )
    await db[Collections.WORKFLOW_TEMPLATES].create_indexes(
        [
            IndexModel([("category", ASCENDING)], name="idx_templates_category"),
        ]
    )

    return list(Collections.ALL)
