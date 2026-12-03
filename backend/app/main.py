"""FastAPI application entrypoint for ADK Studio."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.health import get_health
from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.core.database import db_manager
from app.schemas.health import HealthResponse


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize MongoDB connection/indexes on startup and close cleanly on shutdown."""
    settings = get_settings()
    await db_manager.connect(
        mongodb_url=settings.mongodb_url,
        database_name=settings.mongodb_database,
        init_indexes=True,
    )
    try:
        yield
    finally:
        await db_manager.disconnect()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        debug=settings.debug,
        lifespan=lifespan,
        description=(
            "Backend API for ADK Studio: No-Code Visual Development and "
            "Intelligent Code Generation Platform for Multi-Agent AI Workflows."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_v1_router, prefix=settings.api_v1_prefix)

    @app.get("/", tags=["Root"])
    def read_root() -> dict[str, str]:
        """Provide basic service links for discovery."""
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "health": f"{settings.api_v1_prefix}/health",
            "docs": "/docs",
        }

    @app.get(
        "/health",
        response_model=HealthResponse,
        tags=["Health"],
        summary="Root health alias",
    )
    async def root_health_alias() -> HealthResponse:
        """Convenience root alias delegating to the v1 health check."""
        return await get_health()

    return app


app = create_app()
