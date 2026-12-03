"""Lossless conversion between React Flow frontend graphs and ADK Studio Workflow IR."""

from typing import Any

from pydantic import ValidationError

from app.schemas.workflow_ir import (
    NodeCategory,
    NodeConfiguration,
    NodePosition,
    NodeSubtype,
    PortDirection,
    PortType,
    ReactFlowNodeType,
    WorkflowEdge,
    WorkflowIR,
    WorkflowIdentity,
    WorkflowMetadata,
    WorkflowNode,
    WorkflowSettings,
)
from app.workflow_engine.catalog import (
    SUBTYPE_TO_UI_TYPE,
    default_ports_for_node,
    resolve_port_type,
)


class WorkflowConversionError(ValueError):
    """Raised when a frontend graph or IR payload cannot be converted safely."""


_KNOWN_NODE_KEYS = {"id", "type", "position", "data"}
_KNOWN_EDGE_KEYS = {
    "id",
    "source",
    "sourceHandle",
    "source_handle",
    "target",
    "targetHandle",
    "target_handle",
    "animated",
}


def frontend_graph_to_ir(payload: dict[str, Any]) -> WorkflowIR:
    """
    Convert a Phase 2 React Flow / Zustand workflow payload into ADK Studio Workflow IR.

    Preserves all node IDs, edge IDs, handles, positions, configurations, and metadata.
    """
    if not isinstance(payload, dict):
        raise WorkflowConversionError("Workflow payload must be a JSON object.")

    raw_nodes = payload.get("nodes")
    raw_edges = payload.get("edges")
    if not isinstance(raw_nodes, list):
        raise WorkflowConversionError("Frontend graph must include a 'nodes' list.")
    if not isinstance(raw_edges, list):
        raise WorkflowConversionError("Frontend graph must include an 'edges' list.")

    raw_meta = payload.get("workflowMetadata") or payload.get("metadata") or {}
    if not isinstance(raw_meta, dict):
        raise WorkflowConversionError("'workflowMetadata' must be an object.")

    workflow_name = (
        payload.get("workflowName")
        or payload.get("name")
        or "Untitled Workflow"
    )
    workflow_id = str(raw_meta.get("id") or payload.get("id") or "wf_untitled")
    workflow_description = str(payload.get("description") or "")
    schema_version = str(raw_meta.get("schemaVersion") or payload.get("schema_version") or "1.0.0")

    converted_nodes: list[WorkflowNode] = []
    node_lookup: dict[str, WorkflowNode] = {}

    for index, raw_node in enumerate(raw_nodes):
        if not isinstance(raw_node, dict):
            raise WorkflowConversionError(f"Node at index {index} must be an object.")

        node_id = raw_node.get("id")
        if not node_id or not isinstance(node_id, str):
            raise WorkflowConversionError(f"Node at index {index} is missing a valid string 'id'.")

        raw_data = raw_node.get("data")
        if not isinstance(raw_data, dict):
            raise WorkflowConversionError(f"Node '{node_id}' is missing a 'data' object.")

        raw_category = raw_data.get("category")
        raw_subtype = raw_data.get("subtype")
        if not raw_category or not raw_subtype:
            raise WorkflowConversionError(
                f"Node '{node_id}' must specify 'data.category' and 'data.subtype'."
            )

        try:
            category = NodeCategory(raw_category)
            subtype = NodeSubtype(raw_subtype)
        except ValueError as exc:
            raise WorkflowConversionError(
                f"Node '{node_id}' has unsupported category/subtype: {exc}"
            ) from exc

        raw_ui_type = raw_node.get("type")
        try:
            ui_type = (
                ReactFlowNodeType(raw_ui_type)
                if raw_ui_type
                else SUBTYPE_TO_UI_TYPE[subtype]
            )
        except ValueError as exc:
            raise WorkflowConversionError(
                f"Node '{node_id}' has unsupported React Flow type '{raw_ui_type}'."
            ) from exc

        raw_position = raw_node.get("position") or {}
        raw_config = raw_data.get("config") or {}
        if not isinstance(raw_config, dict):
            raise WorkflowConversionError(f"Node '{node_id}' field 'data.config' must be an object.")

        ui_metadata = {
            k: v for k, v in raw_node.items() if k not in _KNOWN_NODE_KEYS
        }

        try:
            ir_node = WorkflowNode(
                id=node_id,
                category=category,
                subtype=subtype,
                ui_type=ui_type,
                label=str(raw_data.get("label") or ""),
                description=str(raw_data.get("description") or ""),
                position=NodePosition.model_validate(raw_position),
                ports=default_ports_for_node(category, subtype),
                config=NodeConfiguration.model_validate(raw_config),
                ui_metadata=ui_metadata,
            )
        except ValidationError as exc:
            raise WorkflowConversionError(f"Invalid node '{node_id}': {exc}") from exc

        converted_nodes.append(ir_node)
        node_lookup[ir_node.id] = ir_node

    converted_edges: list[WorkflowEdge] = []
    for index, raw_edge in enumerate(raw_edges):
        if not isinstance(raw_edge, dict):
            raise WorkflowConversionError(f"Edge at index {index} must be an object.")

        edge_id = raw_edge.get("id")
        source = raw_edge.get("source")
        target = raw_edge.get("target")
        if not edge_id or not source or not target:
            raise WorkflowConversionError(
                f"Edge at index {index} must specify 'id', 'source', and 'target'."
            )

        source_handle = raw_edge.get("sourceHandle", raw_edge.get("source_handle"))
        target_handle = raw_edge.get("targetHandle", raw_edge.get("target_handle"))

        edge_type = PortType.FLOW
        src_node = node_lookup.get(source)
        if src_node is not None:
            resolved = resolve_port_type(src_node, source_handle, PortDirection.OUTPUT)
            if resolved is not None:
                edge_type = resolved
        elif source_handle == "tool-out" or target_handle == "tools":
            edge_type = PortType.TOOL

        edge_metadata = {
            k: v for k, v in raw_edge.items() if k not in _KNOWN_EDGE_KEYS
        }

        try:
            ir_edge = WorkflowEdge(
                id=str(edge_id),
                source=str(source),
                source_handle=source_handle,
                target=str(target),
                target_handle=target_handle,
                edge_type=edge_type,
                animated=bool(raw_edge.get("animated", True)),
                metadata=edge_metadata,
            )
        except ValidationError as exc:
            raise WorkflowConversionError(f"Invalid edge '{edge_id}': {exc}") from exc

        converted_edges.append(ir_edge)

    meta_payload = {k: v for k, v in raw_meta.items() if k not in {"id", "schemaVersion"}}
    raw_settings = payload.get("settings") or {}

    try:
        return WorkflowIR(
            schema_version=schema_version,
            workflow=WorkflowIdentity(
                id=workflow_id,
                name=str(workflow_name),
                description=workflow_description,
            ),
            nodes=converted_nodes,
            edges=converted_edges,
            settings=WorkflowSettings.model_validate(raw_settings),
            metadata=WorkflowMetadata.model_validate(meta_payload),
        )
    except ValidationError as exc:
        raise WorkflowConversionError(f"Invalid Workflow IR payload: {exc}") from exc


def ir_to_frontend_graph(ir: WorkflowIR) -> dict[str, Any]:
    """
    Convert an ADK Studio Workflow IR instance back into the Phase 2 React Flow
    and Zustand store structure without losing configuration or metadata.
    """
    if not isinstance(ir, WorkflowIR):
        raise WorkflowConversionError("Expected a WorkflowIR instance.")

    frontend_nodes: list[dict[str, Any]] = []
    for node in ir.nodes:
        ui_type = (
            node.ui_type.value
            if node.ui_type is not None
            else SUBTYPE_TO_UI_TYPE[node.subtype].value
        )
        config_dict = node.config.model_dump(by_alias=True, exclude_none=True)

        node_obj: dict[str, Any] = {
            "id": node.id,
            "type": ui_type,
            "position": {
                "x": node.position.x,
                "y": node.position.y,
            },
            "data": {
                "label": node.label,
                "category": node.category.value,
                "subtype": node.subtype.value,
                "description": node.description,
                "config": config_dict,
            },
        }
        if node.ui_metadata:
            node_obj.update(node.ui_metadata)

        frontend_nodes.append(node_obj)

    frontend_edges: list[dict[str, Any]] = []
    for edge in ir.edges:
        edge_obj: dict[str, Any] = {
            "id": edge.id,
            "source": edge.source,
            "target": edge.target,
            "animated": edge.animated,
        }
        if edge.source_handle is not None:
            edge_obj["sourceHandle"] = edge.source_handle
        if edge.target_handle is not None:
            edge_obj["targetHandle"] = edge.target_handle
        if edge.metadata:
            edge_obj.update(edge.metadata)

        frontend_edges.append(edge_obj)

    meta_dict = ir.metadata.model_dump(by_alias=True)
    workflow_metadata = {
        "id": ir.workflow.id,
        "schemaVersion": ir.schema_version,
        **meta_dict,
    }

    return {
        "workflowName": ir.workflow.name,
        "description": ir.workflow.description,
        "nodes": frontend_nodes,
        "edges": frontend_edges,
        "workflowMetadata": workflow_metadata,
        "settings": ir.settings.model_dump(),
    }
