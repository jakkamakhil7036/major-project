"""Pydantic v2 schemas for workflow validation results."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class WorkflowValidationError(BaseModel):
    """Structured blocking validation error."""

    code: str
    message: str
    node_id: str | None = None
    edge_id: str | None = None
    severity: Literal["error"] = "error"


class WorkflowValidationWarning(BaseModel):
    """Structured non-blocking validation warning."""

    code: str
    message: str
    node_id: str | None = None
    edge_id: str | None = None
    severity: Literal["warning"] = "warning"


class NodeValidationIssues(BaseModel):
    """Per-node grouping of validation errors and warnings."""

    errors: list[WorkflowValidationError] = Field(default_factory=list)
    warnings: list[WorkflowValidationWarning] = Field(default_factory=list)


class WorkflowValidationResult(BaseModel):
    """Response schema for workflow validation service and API endpoint."""

    valid: bool
    schema_version: str = "1.0.0"
    errors: list[WorkflowValidationError] = Field(default_factory=list)
    warnings: list[WorkflowValidationWarning] = Field(default_factory=list)
    node_issues: dict[str, NodeValidationIssues] = Field(default_factory=dict)
    checked_at: datetime
