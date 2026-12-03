"""Health check endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter

from app.core.config import get_settings
from app.core.database import check_database_health
from app.schemas.health import DatabaseHealth, HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Check API and MongoDB health")
async def get_health() -> HealthResponse:
    """Return live backend service health and real MongoDB connectivity status."""
    settings = get_settings()
    db_status = DatabaseHealth(**(await check_database_health()))
    overall_status = "ok" if db_status.status == "connected" else "degraded"

    return HealthResponse(
        status=overall_status,
        api_status="healthy",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=datetime.now(timezone.utc),
        database=db_status,
    )
