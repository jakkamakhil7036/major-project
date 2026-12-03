"""Pydantic schemas for service and MongoDB database health responses."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class DatabaseHealth(BaseModel):
    """MongoDB connectivity status reported by the health endpoint."""

    status: Literal["connected", "unreachable"]
    dialect: str = "mongodb"
    database_name: str
    latency_ms: float
    detail: str


class HealthResponse(BaseModel):
    """Response model for GET /api/v1/health."""

    status: Literal["ok", "degraded"]
    api_status: Literal["healthy"] = "healthy"
    service: str
    version: str
    environment: str
    timestamp: datetime
    database: DatabaseHealth
