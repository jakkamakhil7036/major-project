"""Backend validation service for ADK Studio Workflow IR."""

from datetime import datetime, timezone

from app.schemas.validation import (
    NodeValidationIssues,
    WorkflowValidationError,
    WorkflowValidationResult,
    WorkflowValidationWarning,
)
from app.schemas.workflow_ir import (
    NodeCategory,
    NodeSubtype,
    PortDirection,
    WorkflowIR,
    WorkflowNode,
)
from app.workflow_engine.catalog import resolve_port_type


def validate_workflow_ir(ir: WorkflowIR) -> WorkflowValidationResult:
    """
    Validate an ADK Studio Workflow IR graph and node configurations.

    Checks structural integrity (empty graph, duplicate IDs, dangling edges,
    invalid handles/ports, self-connections, duplicate connections), node-level
    configuration requirements (agent instructions, tool/control/data fields),
    and structural warnings (disconnected nodes, missing input/output nodes).
    """
    errors: list[WorkflowValidationError] = []
    warnings: list[WorkflowValidationWarning] = []
    node_issues: dict[str, NodeValidationIssues] = {}

    def record_error(
        code: str,
        message: str,
        node_id: str | None = None,
        edge_id: str | None = None,
    ) -> None:
        item = WorkflowValidationError(
            code=code,
            message=message,
            node_id=node_id,
            edge_id=edge_id,
        )
        errors.append(item)
        if node_id is not None:
            bucket = node_issues.setdefault(node_id, NodeValidationIssues())
            bucket.errors.append(item)

    def record_warning(
        code: str,
        message: str,
        node_id: str | None = None,
        edge_id: str | None = None,
    ) -> None:
        item = WorkflowValidationWarning(
            code=code,
            message=message,
            node_id=node_id,
            edge_id=edge_id,
        )
        warnings.append(item)
        if node_id is not None:
            bucket = node_issues.setdefault(node_id, NodeValidationIssues())
            bucket.warnings.append(item)

    # 1. Empty workflow
    if not ir.nodes:
        record_error(
            code="EMPTY_GRAPH",
            message="Workflow has no nodes. Add at least one node before validating.",
        )
        return WorkflowValidationResult(
            valid=False,
            schema_version=ir.schema_version,
            errors=errors,
            warnings=warnings,
            node_issues=node_issues,
            checked_at=datetime.now(timezone.utc),
        )

    # 2. Duplicate node IDs
    node_map: dict[str, WorkflowNode] = {}
    for node in ir.nodes:
        if node.id in node_map:
            record_error(
                code="DUPLICATE_NODE_ID",
                message=f"Duplicate node ID '{node.id}'. Node IDs must be unique.",
                node_id=node.id,
            )
        else:
            node_map[node.id] = node

    # 3–7. Edge integrity, handles, self-connections, and duplicate connections
    seen_edge_ids: set[str] = set()
    seen_connections: set[tuple[str, str, str, str]] = set()
    connected_node_ids: set[str] = set()

    for edge in ir.edges:
        if edge.id in seen_edge_ids:
            record_error(
                code="DUPLICATE_EDGE_ID",
                message=f"Duplicate edge ID '{edge.id}'. Edge IDs must be unique.",
                edge_id=edge.id,
            )
        else:
            seen_edge_ids.add(edge.id)

        if edge.source == edge.target:
            record_error(
                code="SELF_CONNECTION",
                message=f"Node '{edge.source}' cannot connect to itself (edge '{edge.id}').",
                node_id=edge.source,
                edge_id=edge.id,
            )
            continue

        src_node = node_map.get(edge.source)
        tgt_node = node_map.get(edge.target)
        if src_node is None or tgt_node is None:
            missing_parts = []
            if src_node is None:
                missing_parts.append(f"source '{edge.source}'")
            if tgt_node is None:
                missing_parts.append(f"target '{edge.target}'")
            record_error(
                code="DANGLING_EDGE",
                message=(
                    f"Edge '{edge.id}' references missing node(s): "
                    + ", ".join(missing_parts)
                    + "."
                ),
                node_id=edge.source if src_node is not None else (edge.target if tgt_node is not None else None),
                edge_id=edge.id,
            )
            continue

        connected_node_ids.add(edge.source)
        connected_node_ids.add(edge.target)

        src_port_type = resolve_port_type(src_node, edge.source_handle, PortDirection.OUTPUT)
        if src_port_type is None:
            record_error(
                code="INVALID_SOURCE_HANDLE",
                message=(
                    f"Edge '{edge.id}' uses invalid output handle "
                    f"'{edge.source_handle}' on node '{src_node.label or src_node.id}'."
                ),
                node_id=src_node.id,
                edge_id=edge.id,
            )

        tgt_port_type = resolve_port_type(tgt_node, edge.target_handle, PortDirection.INPUT)
        if tgt_port_type is None:
            record_error(
                code="INVALID_TARGET_HANDLE",
                message=(
                    f"Edge '{edge.id}' uses invalid input handle "
                    f"'{edge.target_handle}' on node '{tgt_node.label or tgt_node.id}'."
                ),
                node_id=tgt_node.id,
                edge_id=edge.id,
            )

        if src_port_type is not None and tgt_port_type is not None and src_port_type != tgt_port_type:
            record_error(
                code="INCOMPATIBLE_PORTS",
                message=(
                    f"Incompatible port types on edge '{edge.id}': "
                    f"'{src_port_type.value}' cannot connect to '{tgt_port_type.value}'."
                ),
                node_id=tgt_node.id,
                edge_id=edge.id,
            )

        conn_key = (
            edge.source,
            edge.source_handle or "__default_out__",
            edge.target,
            edge.target_handle or "__default_in__",
        )
        if conn_key in seen_connections:
            record_error(
                code="DUPLICATE_CONNECTION",
                message=(
                    f"Duplicate connection from '{edge.source}' "
                    f"({edge.source_handle or 'default'}) to '{edge.target}' "
                    f"({edge.target_handle or 'default'})."
                ),
                node_id=edge.target,
                edge_id=edge.id,
            )
        else:
            seen_connections.add(conn_key)

    # 8–11. Node configuration & workflow boundary checks
    has_input_node = False
    has_output_node = False

    for node in ir.nodes:
        display_name = node.label.strip() or node.id
        cfg = node.config

        if not node.label.strip():
            record_error(
                code="MISSING_NODE_NAME",
                message=f"Node '{node.id}' is missing a node name.",
                node_id=node.id,
            )

        if node.category == NodeCategory.AGENT:
            if not (cfg.agent_name and cfg.agent_name.strip()):
                record_error(
                    code="MISSING_AGENT_NAME",
                    message=f"{display_name}: Agent name is required.",
                    node_id=node.id,
                )
            if not (cfg.model and cfg.model.strip()):
                record_error(
                    code="MISSING_MODEL",
                    message=f"{display_name}: Model selection is required.",
                    node_id=node.id,
                )
            if not (cfg.instruction and cfg.instruction.strip()):
                record_error(
                    code="MISSING_INSTRUCTION",
                    message=f"{display_name}: Agent instruction is required.",
                    node_id=node.id,
                )

        elif node.category == NodeCategory.TOOL:
            if not (cfg.tool_name and cfg.tool_name.strip()):
                record_error(
                    code="MISSING_TOOL_NAME",
                    message=f"{display_name}: Tool name is required.",
                    node_id=node.id,
                )
            tool_desc = (cfg.description or node.description or "").strip()
            if not tool_desc:
                record_warning(
                    code="MISSING_TOOL_DESCRIPTION",
                    message=f"{display_name}: Tool description is recommended.",
                    node_id=node.id,
                )

        elif node.category == NodeCategory.CONTROL:
            if not (cfg.control_type and cfg.control_type.strip()):
                record_error(
                    code="MISSING_CONTROL_TYPE",
                    message=f"{display_name}: Control type is required.",
                    node_id=node.id,
                )
            if node.subtype == NodeSubtype.CONDITIONAL and not (
                cfg.condition_expression and cfg.condition_expression.strip()
            ):
                record_error(
                    code="MISSING_CONDITION",
                    message=f"{display_name}: Conditional routing expression is required.",
                    node_id=node.id,
                )

        elif node.category == NodeCategory.DATA:
            if node.subtype == NodeSubtype.INPUT:
                has_input_node = True
                if not (cfg.field_name and cfg.field_name.strip()) or not (
                    cfg.data_type and cfg.data_type.strip()
                ):
                    record_error(
                        code="UNCONFIGURED_INPUT",
                        message=f"{display_name}: Input field name and data type must be configured.",
                        node_id=node.id,
                    )
            elif node.subtype == NodeSubtype.OUTPUT:
                has_output_node = True
                if not (cfg.field_name and cfg.field_name.strip()) or not (
                    cfg.data_type and cfg.data_type.strip()
                ):
                    record_error(
                        code="UNCONFIGURED_OUTPUT",
                        message=f"{display_name}: Output field name and data type must be configured.",
                        node_id=node.id,
                    )

        if len(ir.nodes) > 1 and node.id not in connected_node_ids:
            record_warning(
                code="DISCONNECTED_NODE",
                message=f"{display_name} is disconnected from the rest of the workflow.",
                node_id=node.id,
            )

    if not has_input_node:
        record_warning(
            code="NO_INPUT_NODE",
            message="Workflow does not contain an Input node.",
        )

    if not has_output_node:
        record_warning(
            code="NO_OUTPUT_NODE",
            message="Workflow does not contain an Output node.",
        )

    return WorkflowValidationResult(
        valid=len(errors) == 0,
        schema_version=ir.schema_version,
        errors=errors,
        warnings=warnings,
        node_issues=node_issues,
        checked_at=datetime.now(timezone.utc),
    )
