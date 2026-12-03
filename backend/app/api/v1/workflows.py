"""Workflow validation endpoints under /api/v1/workflows."""

from fastapi import APIRouter

from app.schemas.validation import WorkflowValidationResult
from app.schemas.workflow_ir import WorkflowIR
from app.workflow_engine.validator import validate_workflow_ir

router = APIRouter(prefix="/workflows", tags=["Workflows"])


@router.post(
    "/validate",
    response_model=WorkflowValidationResult,
    summary="Validate a Workflow IR payload",
)
def validate_workflow(workflow_ir: WorkflowIR) -> WorkflowValidationResult:
    """
    Validate an ADK Studio Workflow IR JSON payload using Pydantic schema checks
    and the backend graph validation service.
    """
    return validate_workflow_ir(workflow_ir)
