"""Node catalog, React Flow type mappings, and port resolution helpers."""

from app.schemas.workflow_ir import (
    NodeCategory,
    NodeSubtype,
    PortDefinition,
    PortDirection,
    PortPosition,
    PortType,
    ReactFlowNodeType,
    WorkflowNode,
)

SUBTYPE_TO_UI_TYPE: dict[NodeSubtype, ReactFlowNodeType] = {
    NodeSubtype.LLM_AGENT: ReactFlowNodeType.AGENT_NODE,
    NodeSubtype.COORDINATOR_AGENT: ReactFlowNodeType.AGENT_NODE,
    NodeSubtype.SPECIALIST_AGENT: ReactFlowNodeType.AGENT_NODE,
    NodeSubtype.CALCULATOR: ReactFlowNodeType.TOOL_NODE,
    NodeSubtype.SEARCH_TOOL: ReactFlowNodeType.TOOL_NODE,
    NodeSubtype.PYTHON_FUNCTION: ReactFlowNodeType.TOOL_NODE,
    NodeSubtype.CUSTOM_API_TOOL: ReactFlowNodeType.TOOL_NODE,
    NodeSubtype.SEQUENTIAL: ReactFlowNodeType.CONTROL_NODE,
    NodeSubtype.PARALLEL: ReactFlowNodeType.CONTROL_NODE,
    NodeSubtype.CONDITIONAL: ReactFlowNodeType.CONTROL_NODE,
    NodeSubtype.INPUT: ReactFlowNodeType.INPUT_NODE,
    NodeSubtype.OUTPUT: ReactFlowNodeType.OUTPUT_NODE,
}


def default_ports_for_node(
    category: NodeCategory,
    subtype: NodeSubtype,
) -> list[PortDefinition]:
    """Return canonical input/output handle definitions matching Phase 2 custom nodes."""
    if category == NodeCategory.AGENT:
        return [
            PortDefinition(
                id="in",
                direction=PortDirection.INPUT,
                port_type=PortType.FLOW,
                position=PortPosition.LEFT,
            ),
            PortDefinition(
                id="tools",
                direction=PortDirection.INPUT,
                port_type=PortType.TOOL,
                position=PortPosition.BOTTOM,
                label="Tool attachment port",
            ),
            PortDefinition(
                id="out",
                direction=PortDirection.OUTPUT,
                port_type=PortType.FLOW,
                position=PortPosition.RIGHT,
            ),
        ]

    if category == NodeCategory.TOOL:
        return [
            PortDefinition(
                id="tool-out",
                direction=PortDirection.OUTPUT,
                port_type=PortType.TOOL,
                position=PortPosition.RIGHT,
            ),
        ]

    if category == NodeCategory.CONTROL:
        return [
            PortDefinition(
                id="in",
                direction=PortDirection.INPUT,
                port_type=PortType.FLOW,
                position=PortPosition.LEFT,
            ),
            PortDefinition(
                id="out",
                direction=PortDirection.OUTPUT,
                port_type=PortType.FLOW,
                position=PortPosition.RIGHT,
            ),
        ]

    if subtype == NodeSubtype.INPUT:
        return [
            PortDefinition(
                id="out",
                direction=PortDirection.OUTPUT,
                port_type=PortType.FLOW,
                position=PortPosition.RIGHT,
            ),
        ]

    if subtype == NodeSubtype.OUTPUT:
        return [
            PortDefinition(
                id="in",
                direction=PortDirection.INPUT,
                port_type=PortType.FLOW,
                position=PortPosition.LEFT,
            ),
        ]

    return []


def resolve_port_type(
    node: WorkflowNode,
    handle_id: str | None,
    direction: PortDirection,
) -> PortType | None:
    """
    Resolve the semantic PortType (`flow` or `tool`) for a node handle.

    - If `handle_id` is explicitly provided, it must match a valid port for `direction`.
    - If `handle_id` is None, resolve the primary default port for `direction`
      (if the node supports connections in that direction).
    """
    ports = node.ports or default_ports_for_node(node.category, node.subtype)
    matching_direction = [p for p in ports if p.direction == direction]
    if not matching_direction:
        return None

    if handle_id is not None:
        for port in matching_direction:
            if port.id == handle_id:
                return port.port_type
        return None

    # Default handle fallback when handle_id is omitted in minimal IR payloads
    for preferred in ("out", "in", "tool-out"):
        for port in matching_direction:
            if port.id == preferred:
                return port.port_type
    return matching_direction[0].port_type
