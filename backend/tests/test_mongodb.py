"""
Phase 3.2 MongoDB Integration & Unit Tests.

- Real MongoDB integration tests run against an isolated temporary database
  (`adk_studio_test_<uuid>`) and drop only that temporary database in teardown.
- Mocked/unavailable database behavior is tested separately and explicitly labeled.
"""

from collections.abc import AsyncIterator
import uuid

from bson import ObjectId
from fastapi.testclient import TestClient
import pytest
import pytest_asyncio
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError, PyMongoError

from app.core.config import get_settings
from app.core.database import MongoDBManager, db_manager, get_database
from app.main import create_app
from app.models.mongodb import Collections, ensure_collections_and_indexes
from app.repositories import (
    ExecutionRepository,
    ProjectRepository,
    UserRepository,
    WorkflowRepository,
    WorkflowTemplateRepository,
    WorkflowVersionRepository,
)
from app.schemas.workflow_ir import WorkflowIR
from tests.test_workflow_ir import build_valid_ir


@pytest_asyncio.fixture
async def isolated_mongo_db() -> AsyncIterator[tuple[MongoDBManager, AsyncDatabase]]:
    """
    Provide a live async MongoDB connection to an isolated temporary test database.
    Skips integration tests cleanly if no local MongoDB server is reachable.
    """
    settings = get_settings()
    test_db_name = f"{settings.mongodb_test_database}_{uuid.uuid4().hex[:8]}"
    manager = MongoDBManager()

    try:
        db = await manager.connect(
            mongodb_url=settings.mongodb_url,
            database_name=test_db_name,
            init_indexes=False,
        )
        await db.command("ping")
    except (PyMongoError, OSError, TimeoutError) as exc:
        await manager.disconnect()
        pytest.skip(f"Local MongoDB unavailable for integration test: {exc}")

    await ensure_collections_and_indexes(db)
    try:
        yield manager, db
    finally:
        await manager.client.drop_database(test_db_name)  # type: ignore[union-attr]
        await manager.disconnect()


async def test_mongodb_connection_and_database_selection(
    isolated_mongo_db: tuple[MongoDBManager, AsyncDatabase],
) -> None:
    """1 & 2. Verify live async MongoDB connection, ping, and isolated DB selection."""
    manager, db = isolated_mongo_db
    ping_res = await db.command("ping")
    assert ping_res.get("ok") == 1
    assert db.name.startswith(get_settings().mongodb_test_database)
    assert manager.get_database().name == db.name


async def test_collection_initialization_and_indexes(
    isolated_mongo_db: tuple[MongoDBManager, AsyncDatabase],
) -> None:
    """3. Verify all 7 collections and required unique/compound indexes are created."""
    _, db = isolated_mongo_db
    names = set(await db.list_collection_names())
    for expected in Collections.ALL:
        assert expected in names

    user_indexes = await db[Collections.USERS].index_information()
    assert user_indexes["uq_users_email"]["unique"] is True

    version_indexes = await db[Collections.WORKFLOW_VERSIONS].index_information()
    assert version_indexes["uq_workflow_version"]["unique"] is True
    assert version_indexes["uq_workflow_version"]["key"] == [
        ("workflow_id", 1),
        ("version_number", 1),
    ]


async def test_unique_email_index_enforced(
    isolated_mongo_db: tuple[MongoDBManager, AsyncDatabase],
) -> None:
    """4. Verify duplicate email addresses are rejected by the unique index."""
    _, db = isolated_mongo_db
    user_repo = UserRepository(db)

    created = await user_repo.create(
        email="Researcher@Example.com",
        password_hash="placeholder_hash",
        full_name="Ada Researcher",
    )
    assert created["email"] == "researcher@example.com"
    assert isinstance(created["id"], str)

    with pytest.raises(DuplicateKeyError):
        await user_repo.create(
            email="researcher@example.com",
            password_hash="another_hash",
            full_name="Duplicate User",
        )


async def test_project_and_workflow_ir_persistence_and_objectid_serialization(
    isolated_mongo_db: tuple[MongoDBManager, AsyncDatabase],
) -> None:
    """5, 6, 7 & 10. Verify project/workflow CRUD, Workflow IR validation & persistence, and ObjectId serialization."""
    _, db = isolated_mongo_db
    user_repo = UserRepository(db)
    project_repo = ProjectRepository(db)
    workflow_repo = WorkflowRepository(db)

    user = await user_repo.create(
        email="owner@adkstudio.dev",
        password_hash="hash_1",
        full_name="Workflow Owner",
    )
    project = await project_repo.create(
        user_id=user["id"],
        name="Multi-Agent Research",
        description="Capstone experiments",
    )
    assert isinstance(project["id"], str)
    assert project["user_id"] == user["id"]

    fetched_project = await project_repo.get_by_id(project["id"])
    assert fetched_project is not None
    assert fetched_project["name"] == "Multi-Agent Research"

    ir_payload = build_valid_ir()
    workflow = await workflow_repo.create(
        project_id=project["id"],
        name="Simple Q&A Workflow",
        workflow_data=ir_payload,
        description="Persisted Workflow IR test",
    )
    assert isinstance(workflow["id"], str)
    assert workflow["project_id"] == project["id"]
    assert workflow["schema_version"] == "1.0.0"

    # Verify native ObjectId storage directly in raw MongoDB document
    raw_doc = await db[Collections.WORKFLOWS].find_one({"_id": ObjectId(workflow["id"])})
    assert raw_doc is not None
    assert isinstance(raw_doc["_id"], ObjectId)
    assert isinstance(raw_doc["project_id"], ObjectId)

    # Verify persisted workflow_data re-validates cleanly into WorkflowIR
    fetched_wf = await workflow_repo.get_by_id(workflow["id"])
    assert fetched_wf is not None
    reloaded_ir = WorkflowIR.model_validate(fetched_wf["workflow_data"])
    assert len(reloaded_ir.nodes) == 3
    assert len(reloaded_ir.edges) == 2


async def test_workflow_version_persistence_and_compound_index(
    isolated_mongo_db: tuple[MongoDBManager, AsyncDatabase],
) -> None:
    """8 & 9. Verify workflow version snapshots and unique compound (workflow_id, version_number) index."""
    _, db = isolated_mongo_db
    user_repo = UserRepository(db)
    project_repo = ProjectRepository(db)
    workflow_repo = WorkflowRepository(db)
    version_repo = WorkflowVersionRepository(db)

    user = await user_repo.create("ver@adkstudio.dev", "h", "Version User")
    project = await project_repo.create(user["id"], "Versioned Project")
    ir_payload = build_valid_ir()
    workflow = await workflow_repo.create(project["id"], "Versioned WF", ir_payload)

    v1 = await version_repo.create_version(workflow["id"], 1, ir_payload)
    assert v1["version_number"] == 1
    assert v1["workflow_id"] == workflow["id"]

    fetched_v1 = await version_repo.get_by_workflow_and_version(workflow["id"], 1)
    assert fetched_v1 is not None
    assert fetched_v1["id"] == v1["id"]

    with pytest.raises(DuplicateKeyError):
        await version_repo.create_version(workflow["id"], 1, ir_payload)


async def test_execution_and_template_repositories(
    isolated_mongo_db: tuple[MongoDBManager, AsyncDatabase],
) -> None:
    """Verify execution/event separation and workflow template repositories."""
    _, db = isolated_mongo_db
    user_repo = UserRepository(db)
    project_repo = ProjectRepository(db)
    workflow_repo = WorkflowRepository(db)
    exec_repo = ExecutionRepository(db)
    tpl_repo = WorkflowTemplateRepository(db)

    user = await user_repo.create("exec@adkstudio.dev", "h", "Exec User")
    project = await project_repo.create(user["id"], "Exec Project")
    ir_payload = build_valid_ir()
    workflow = await workflow_repo.create(project["id"], "Exec WF", ir_payload)

    execution = await exec_repo.create_execution(workflow["id"], status="queued")
    event = await exec_repo.append_event(
        execution["id"],
        event_type="node_started",
        message="Started Input node",
        metadata={"node_id": "node_input_1"},
    )
    events = await exec_repo.list_events(execution["id"])
    assert len(events) == 1
    assert events[0]["id"] == event["id"]

    tpl = await tpl_repo.create_template(
        name="Starter Q&A",
        description="Basic Q&A template",
        category="research",
        workflow_data=ir_payload,
    )
    templates = await tpl_repo.list_templates(category="research")
    assert any(t["id"] == tpl["id"] for t in templates)


def test_health_endpoint_with_live_mongodb(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """11. Integration test: GET /api/v1/health reports connected when MongoDB is available."""
    import asyncio

    settings = get_settings()
    test_db_name = f"{settings.mongodb_test_database}_health_{uuid.uuid4().hex[:6]}"
    monkeypatch.setattr(settings, "mongodb_database", test_db_name)

    try:
        with TestClient(create_app()) as client:
            resp = client.get("/api/v1/health")
            assert resp.status_code == 200
            body = resp.json()

            if body["database"]["status"] != "connected":
                pytest.skip(f"Local MongoDB unavailable for live health check: {body['database']['detail']}")

            assert body["status"] == "ok"
            assert body["api_status"] == "healthy"
            assert body["database"]["dialect"] == "mongodb"
            assert body["database"]["database_name"] == test_db_name
            assert get_database().name == test_db_name
            assert "mongodb://" not in resp.text
    finally:
        async def _cleanup() -> None:
            client = db_manager.build_client(mongodb_url=settings.mongodb_url)
            try:
                await client.drop_database(test_db_name)
            except PyMongoError:
                pass
            finally:
                await client.aclose()

        asyncio.run(_cleanup())


def test_health_endpoint_when_mongodb_unavailable_mocked(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """12. Unit test (mocked failure): GET /api/v1/health returns degraded cleanly when DB is down."""

    async def fake_unreachable_health(*args, **kwargs) -> dict:
        return {
            "status": "unreachable",
            "dialect": "mongodb",
            "database_name": "adk_studio",
            "latency_ms": 12.5,
            "detail": "MongoDB unavailable (ServerSelectionTimeoutError).",
        }

    monkeypatch.setattr(db_manager, "check_health", fake_unreachable_health)

    with TestClient(create_app()) as client:
        resp = client.get("/api/v1/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "degraded"
        assert body["api_status"] == "healthy"
        assert body["database"]["status"] == "unreachable"
        assert body["database"]["database_name"] == "adk_studio"
