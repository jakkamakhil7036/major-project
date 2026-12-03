"""Tests for Phase 1/3.2 root, CORS, Swagger docs, and MongoDB health endpoints."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.database import MongoDBManager
from app.main import create_app


def test_settings_parses_comma_separated_cors_from_dotenv(tmp_path: Path) -> None:
    """Settings should parse comma-separated CORS_ORIGINS and MongoDB settings from .env."""
    env_file = tmp_path / ".env"
    env_file.write_text(
        (
            "CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173\n"
            'APP_NAME="ADK Test"\n'
            "MONGODB_URL=mongodb://localhost:27017\n"
            "MONGODB_DATABASE=adk_studio_unit\n"
        ),
        encoding="utf-8",
    )
    loaded = Settings(_env_file=env_file)
    assert loaded.cors_origins == ["http://localhost:5173", "http://127.0.0.1:5173"]
    assert loaded.app_name == "ADK Test"
    assert loaded.mongodb_url == "mongodb://localhost:27017"
    assert loaded.mongodb_database == "adk_studio_unit"


def test_root_endpoint() -> None:
    """Root endpoint should expose service metadata and health URL."""
    with TestClient(create_app()) as client:
        response = client.get("/")

        assert response.status_code == 200
        payload = response.json()
        assert payload["service"] == "ADK Studio API"
        assert payload["health"] == "/api/v1/health"
        assert payload["docs"] == "/docs"


def test_health_endpoint_structure() -> None:
    """Health endpoint should return real API and MongoDB status without leaking secrets."""
    with TestClient(create_app()) as client:
        response = client.get("/api/v1/health")

        assert response.status_code == 200
        payload = response.json()
        assert payload["service"] == "ADK Studio API"
        assert payload["api_status"] == "healthy"
        assert payload["status"] in {"ok", "degraded"}
        assert payload["database"]["dialect"] == "mongodb"
        assert payload["database"]["status"] in {"connected", "unreachable"}
        assert payload["database"]["database_name"]
        assert "mongodb://" not in response.text
        assert "mongodb+srv://" not in response.text


def test_cors_headers_for_frontend_origin() -> None:
    """Frontend dev server origin should be allowed via CORS."""
    with TestClient(create_app()) as client:
        response = client.get(
            "/api/v1/health",
            headers={"Origin": "http://localhost:5173"},
        )

        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_cors_preflight_127_origin() -> None:
    """CORS preflight OPTIONS request should succeed for 127.0.0.1:5173."""
    with TestClient(create_app()) as client:
        response = client.options(
            "/api/v1/health",
            headers={
                "Origin": "http://127.0.0.1:5173",
                "Access-Control-Request-Method": "GET",
            },
        )

        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == "http://127.0.0.1:5173"


def test_root_health_alias_and_swagger_docs() -> None:
    """Root /health alias, /docs Swagger UI, and /openapi.json should all be reachable."""
    with TestClient(create_app()) as client:
        health_alias = client.get("/health")
        assert health_alias.status_code == 200
        assert health_alias.json()["database"]["dialect"] == "mongodb"

        docs = client.get("/docs")
        assert docs.status_code == 200
        assert "Swagger UI" in docs.text

        openapi = client.get("/openapi.json")
        assert openapi.status_code == 200
        assert "/api/v1/health" in openapi.json()["paths"]


async def test_health_check_unit_unreachable_db() -> None:
    """Unit test: unavailable MongoDB returns unreachable without crashing or leaking URI."""
    manager = MongoDBManager()
    unreachable_client = manager.build_client(
        mongodb_url="mongodb://secretuser:secretpass@127.0.0.1:27999",
        connect_timeout_ms=200,
        server_selection_timeout_ms=200,
    )
    try:
        status = await manager.check_health(
            client=unreachable_client,
            database_name="adk_studio_unreachable",
        )
        assert status["status"] == "unreachable"
        assert status["dialect"] == "mongodb"
        assert status["database_name"] == "adk_studio_unreachable"
        assert "secretuser" not in status["detail"]
        assert "secretpass" not in status["detail"]
        assert "mongodb://" not in status["detail"]
    finally:
        await unreachable_client.aclose()
