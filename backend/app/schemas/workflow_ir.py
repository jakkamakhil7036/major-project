"""Pydantic v2 schemas for ADK Studio Workflow Intermediate Representation (IR)."""

from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class NodeCategory(str, Enum):
    """Supported top-level node categories in ADK Studio."""

    AGENT = "agent"
    TOOL = "tool"
    CONTROL = "control"
    DATA = "data"


class NodeSubtype(str, Enum):
    """Supported node subtypes derived from the Phase 2 Visual Editor."""

    LLM_AGENT = "llm_agent"
    COORDINATOR_AGENT = "coordinator_agent"
    SPECIALIST_AGENT = "specialist_agent"

    CALCULATOR = "calculator"
    SEARCH_TOOL = "search_tool"
    PYTHON_FUNCTION = "python_function"
    CUSTOM_API_TOOL = "custom_api_tool"

    SEQUENTIAL = "sequential"
    PARALLEL = "parallel"
    CONDITIONAL = "conditional"

    INPUT = "input"
    OUTPUT = "output"


class ReactFlowNodeType(str, Enum):
    """React Flow custom node component names."""

    AGENT_NODE = "agentNode"
    TOOL_NODE = "toolNode"
    CONTROL_NODE = "controlNode"
    INPUT_NODE = "inputNode"
    OUTPUT_NODE = "outputNode"


class PortDirection(str, Enum):
    """Direction of data/control/tool flow on a port."""

    INPUT = "input"
    OUTPUT = "output"


class PortType(str, Enum):
    """Semantic compatibility type for node ports."""

    FLOW = "flow"
    TOOL = "tool"


class PortPosition(str, Enum):
    """Visual side of the node where a handle is anchored."""

    LEFT = "left"
    RIGHT = "right"
    TOP = "top"
    BOTTOM = "bottom"


class ExecutionMode(str, Enum):
    """Supported workflow-level execution strategies."""

    SEQUENTIAL = "sequential"
    PARALLEL = "parallel"
    CONDITIONAL = "conditional"
    EVENT_DRIVEN = "event_driven"


CATEGORY_SUBTYPES: dict[NodeCategory, set[NodeSubtype]] = {
    NodeCategory.AGENT: {
        NodeSubtype.LLM_AGENT,
        NodeSubtype.COORDINATOR_AGENT,
        NodeSubtype.SPECIALIST_AGENT,
    },
    NodeCategory.TOOL: {
        NodeSubtype.CALCULATOR,
        NodeSubtype.SEARCH_TOOL,
        NodeSubtype.PYTHON_FUNCTION,
        NodeSubtype.CUSTOM_API_TOOL,
    },
    NodeCategory.CONTROL: {
        NodeSubtype.SEQUENTIAL,
        NodeSubtype.PARALLEL,
        NodeSubtype.CONDITIONAL,
    },
    NodeCategory.DATA: {
        NodeSubtype.INPUT,
        NodeSubtype.OUTPUT,
    },
}


class NodePosition(BaseModel):
    """2D canvas coordinates for a node."""

    x: float = 0.0
    y: float = 0.0


class PortDefinition(BaseModel):
    """Input or output handle definition on a workflow node."""

    id: str = Field(..., min_length=1)
    direction: PortDirection
    port_type: PortType = PortType.FLOW
    position: PortPosition = PortPosition.RIGHT
    label: str | None = None


class ToolParameter(BaseModel):
    """Parameter schema item for Tool nodes."""

    name: str = Field(..., min_length=1)
    type: str = Field(default="string", min_length=1)
    description: str = ""
    required: bool = True


class NodeConfiguration(BaseModel):
    """
    Unified node configuration schema supporting Agent, Tool, Control, and Data nodes.

    Accepts both frontend camelCase keys (via aliases) and Python snake_case keys,
    and preserves optional/custom keys via `extra="allow"`.
    """

    model_config = ConfigDict(populate_by_name=True, extra="allow")

    # Agent fields
    agent_name: str | None = Field(default=None, alias="agentName")
    model: str | None = None
    instruction: str | None = None
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)

    # Tool fields
    tool_name: str | None = Field(default=None, alias="toolName")
    parameters: list[ToolParameter] | None = None

    # Control fields
    control_type: str | None = Field(default=None, alias="controlType")
    routing_config: str | None = Field(default=None, alias="routingConfig")
    max_concurrency: int | None = Field(default=None, ge=1, alias="maxConcurrency")
    condition_expression: str | None = Field(default=None, alias="conditionExpression")

    # Data (Input/Output) fields
    field_name: str | None = Field(default=None, alias="fieldName")
    data_type: str | None = Field(default=None, alias="dataType")

    # Shared optional description
    description: str | None = None


class WorkflowNode(BaseModel):
    """Canonical representation of a single node in ADK Studio Workflow IR."""

    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(..., min_length=1)
    category: NodeCategory
    subtype: NodeSubtype
    ui_type: ReactFlowNodeType | None = None
    label: str = Field(default="", max_length=200)
    description: str = ""
    position: NodePosition = Field(default_factory=NodePosition)
    ports: list[PortDefinition] = Field(default_factory=list)
    config: NodeConfiguration = Field(default_factory=NodeConfiguration)
    ui_metadata: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_category_subtype_match(self) -> "WorkflowNode":
        """Ensure the subtype belongs to the declared node category."""
        allowed = CATEGORY_SUBTYPES.get(self.category, set())
        if self.subtype not in allowed:
            raise ValueError(
                f"Subtype '{self.subtype.value}' is not valid for category '{self.category.value}'."
            )
        return self


class WorkflowEdge(BaseModel):
    """Directed connection between a source node port and a target node port."""

    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(..., min_length=1)
    source: str = Field(..., min_length=1)
    source_handle: str | None = Field(default=None, alias="sourceHandle")
    target: str = Field(..., min_length=1)
    target_handle: str | None = Field(default=None, alias="targetHandle")
    edge_type: PortType = PortType.FLOW
    condition: str | None = None
    animated: bool = True
    metadata: dict[str, Any] = Field(default_factory=dict)


class WorkflowIdentity(BaseModel):
    """Core identity block for a workflow."""

    id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1, max_length=200)
    description: str = ""


class WorkflowSettings(BaseModel):
    """Execution and runtime configuration defaults stored with the workflow IR."""

    execution_mode: ExecutionMode = ExecutionMode.SEQUENTIAL
    default_model: str = "gemini-2.5-flash"
    timeout_seconds: int = Field(default=300, ge=1, le=3600)
    max_steps: int = Field(default=25, ge=1, le=500)


class WorkflowMetadata(BaseModel):
    """Authoring and lifecycle metadata preserved across conversions."""

    model_config = ConfigDict(populate_by_name=True, extra="allow")

    source: Literal["visual", "sample_template", "ai_generated", "hybrid", "api"] = "visual"
    created_at: str | None = Field(default=None, alias="createdAt")
    updated_at: str | None = Field(default=None, alias="updatedAt")
    last_saved_at: str | None = Field(default=None, alias="lastSavedAt")
    is_dirty: bool = Field(default=False, alias="isDirty")
    tags: list[str] = Field(default_factory=list)


class WorkflowIR(BaseModel):
    """
    Canonical ADK Studio Workflow Intermediate Representation (IR).

    Validates structural schema and types. Graph-level semantic diagnostics
    (duplicate IDs, dangling edges, missing instructions, disconnected nodes)
    are evaluated by `validate_workflow_ir` so `/workflows/validate` can return
    structured errors and warnings instead of failing with HTTP 422.
    """

    schema_version: str = Field(default="1.0.0", pattern=r"^\d+\.\d+\.\d+$")
    workflow: WorkflowIdentity
    nodes: list[WorkflowNode] = Field(default_factory=list)
    edges: list[WorkflowEdge] = Field(default_factory=list)
    settings: WorkflowSettings = Field(default_factory=WorkflowSettings)
    metadata: WorkflowMetadata = Field(default_factory=WorkflowMetadata)


class StrictWorkflowIR(WorkflowIR):
    """
    Strict variant of WorkflowIR that enforces unique node/edge IDs and valid
    edge node references directly inside Pydantic validation.
    """

    @model_validator(mode="after")
    def validate_graph_integrity(self) -> "StrictWorkflowIR":
        """Reject duplicate IDs and edges referencing non-existent nodes."""
        seen_node_ids: set[str] = set()
        for node in self.nodes:
            if node.id in seen_node_ids:
                raise ValueError(f"Duplicate node ID '{node.id}'.")
            seen_node_ids.add(node.id)

        seen_edge_ids: set[str] = set()
        for edge in self.edges:
            if edge.id in seen_edge_ids:
                raise ValueError(f"Duplicate edge ID '{edge.id}'.")
            seen_edge_ids.add(edge.id)
            if edge.source not in seen_node_ids:
                raise ValueError(f"Edge '{edge.id}' references missing source node '{edge.source}'.")
            if edge.target not in seen_node_ids:
                raise ValueError(f"Edge '{edge.id}' references missing target node '{edge.target}'.")
            if edge.source == edge.target:
                raise ValueError(f"Edge '{edge.id}' creates an invalid self-connection on '{edge.source}'.")

        return self
