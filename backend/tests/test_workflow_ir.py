"""Tests for ADK Studio Workflow IR schemas, serialization, validation, and API."""

from copy import deepcopy

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import create_app
from app.schemas.workflow_ir import StrictWorkflowIR, WorkflowIR
from app.workflow_engine.serializer import (
    WorkflowConversionError,
    frontend_graph_to_ir,
    ir_to_frontend_graph,
)
from app.workflow_engine.validator import validate_workflow_ir


def build_sample_frontend_graph() -> dict:
    """Return a realistic Phase 2 React Flow graph including Agent, Tool, Control, and Data nodes."""
    return {
        "workflowName": "Research Assistant Pipeline",
        "description": "Sample multi-agent research workflow",
        "workflowMetadata": {
            "id": "wf_sample_001",
            "schemaVersion": "1.0.0",
            "createdAt": "2026-12-03T09:00:00Z",
            "updatedAt": "2026-12-03T09:15:00Z",
            "lastSavedAt": "2026-12-03T09:15:00Z",
            "isDirty": False,
            "source": "visual",
        },
        "nodes": [
            {
                "id": "node_input_1",
                "type": "inputNode",
                "position": {"x": 60, "y": 180},
                "data": {
                    "label": "Input",
                    "category": "data",
                    "subtype": "input",
                    "description": "User query",
                    "config": {
                        "fieldName": "research_topic",
                        "dataType": "string",
                        "description": "Topic submitted to the pipeline.",
                    },
                },
            },
            {
                "id": "node_llm_agent_2",
                "type": "agentNode",
                "position": {"x": 340, "y": 180},
                "data": {
                    "label": "Research Agent",
                    "category": "agent",
                    "subtype": "llm_agent",
                    "description": "Primary research agent",
                    "config": {
                        "agentName": "research_agent",
                        "model": "gemini-2.5-flash",
                        "instruction": "Collect relevant evidence for the research topic.",
                        "temperature": 0.3,
                        "description": "Primary information-gathering agent.",
                        "customFlag": True,
                    },
                },
            },
            {
                "id": "node_search_tool_3",
                "type": "toolNode",
                "position": {"x": 340, "y": 380},
                "data": {
                    "label": "Search Tool",
                    "category": "tool",
                    "subtype": "search_tool",
                    "description": "Web search helper",
                    "config": {
                        "toolName": "search_tool",
                        "description": "Search external knowledge sources.",
                        "parameters": [
                            {
                                "name": "query",
                                "type": "string",
                                "description": "Search query text",
                                "required": True,
                            }
                        ],
                    },
                },
            },
            {
                "id": "node_output_4",
                "type": "outputNode",
                "position": {"x": 660, "y": 180},
                "data": {
                    "label": "Output",
                    "category": "data",
                    "subtype": "output",
                    "description": "Final answer",
                    "config": {
                        "fieldName": "final_report",
                        "dataType": "string",
                        "description": "Final synthesized output.",
                    },
                },
            },
        ],
        "edges": [
            {
                "id": "edge_input_research",
                "source": "node_input_1",
                "sourceHandle": "out",
                "target": "node_llm_agent_2",
                "targetHandle": "in",
                "animated": True,
            },
            {
                "id": "edge_tool_research",
                "source": "node_search_tool_3",
                "sourceHandle": "tool-out",
                "target": "node_llm_agent_2",
                "targetHandle": "tools",
                "animated": True,
            },
            {
                "id": "edge_research_output",
                "source": "node_llm_agent_2",
                "sourceHandle": "out",
                "target": "node_output_4",
                "targetHandle": "in",
                "animated": True,
            },
        ],
    }


def build_valid_ir() -> dict:
    """Build a valid Workflow IR dictionary for Input -> Agent -> Output."""
    return {
        "schema_version": "1.0.0",
        "workflow": {
            "id": "wf_qa_001",
            "name": "Input Agent Output Workflow",
            "description": "Minimal valid workflow",
        },
        "nodes": [
            {
                "id": "node_input_1",
                "category": "data",
                "subtype": "input",
                "ui_type": "inputNode",
                "label": "Input",
                "position": {"x": 50, "y": 100},
                "config": {
                    "fieldName": "user_query",
                    "dataType": "string",
                },
            },
            {
                "id": "node_llm_agent_2",
                "category": "agent",
                "subtype": "llm_agent",
                "ui_type": "agentNode",
                "label": "Answer Agent",
                "position": {"x": 300, "y": 100},
                "config": {
                    "agentName": "answer_agent",
                    "model": "gemini-2.5-flash",
                    "instruction": "Answer clearly.",
                    "temperature": 0.4,
                },
            },
            {
                "id": "node_output_3",
                "category": "data",
                "subtype": "output",
                "ui_type": "outputNode",
                "label": "Output",
                "position": {"x": 550, "y": 100},
                "config": {
                    "fieldName": "final_response",
                    "dataType": "string",
                },
            },
        ],
        "edges": [
            {
                "id": "edge_1",
                "source": "node_input_1",
                "sourceHandle": "out",
                "target": "node_llm_agent_2",
                "targetHandle": "in",
            },
            {
                "id": "edge_2",
                "source": "node_llm_agent_2",
                "sourceHandle": "out",
                "target": "node_output_3",
                "targetHandle": "in",
            },
        ],
        "settings": {"execution_mode": "sequential"},
        "metadata": {"source": "visual"},
    }


def test_valid_workflow_ir_and_strict_schema() -> None:
    """Valid Input -> Agent -> Output IR should pass Pydantic and validation service."""
    raw = build_valid_ir()
    ir = StrictWorkflowIR.model_validate(raw)
    result = validate_workflow_ir(ir)

    assert result.valid is True
    assert result.errors == []
    assert result.warnings == []


def test_invalid_workflow_ir_rejected_by_pydantic() -> None:
    """Malformed Workflow IR (bad schema version, mismatched subtype/category) should raise ValidationError."""
    bad_ir = build_valid_ir()
    bad_ir["schema_version"] = "not-semver"
    with pytest.raises(ValidationError):
        WorkflowIR.model_validate(bad_ir)

    mismatched = build_valid_ir()
    mismatched["nodes"][0]["category"] = "agent"
    mismatched["nodes"][0]["subtype"] = "input"
    with pytest.raises(ValidationError):
        WorkflowIR.model_validate(mismatched)


def test_duplicate_node_ids_detected() -> None:
    """Duplicate node IDs should fail both StrictWorkflowIR and validation service."""
    raw = build_valid_ir()
    raw["nodes"].append(deepcopy(raw["nodes"][0]))

    with pytest.raises(ValidationError, match="Duplicate node ID"):
        StrictWorkflowIR.model_validate(raw)

    ir = WorkflowIR.model_validate(raw)
    result = validate_workflow_ir(ir)
    assert result.valid is False
    assert any(err.code == "DUPLICATE_NODE_ID" for err in result.errors)


def test_invalid_edge_references_detected() -> None:
    """Edges referencing non-existent nodes should be flagged as DANGLING_EDGE."""
    raw = build_valid_ir()
    raw["edges"].append(
        {
            "id": "edge_missing",
            "source": "node_input_1",
            "sourceHandle": "out",
            "target": "does_not_exist",
            "targetHandle": "in",
        }
    )

    with pytest.raises(ValidationError, match="missing target node"):
        StrictWorkflowIR.model_validate(raw)

    ir = WorkflowIR.model_validate(raw)
    result = validate_workflow_ir(ir)
    assert result.valid is False
    assert any(
        err.code == "DANGLING_EDGE" and err.edge_id == "edge_missing"
        for err in result.errors
    )


def test_invalid_ports_and_incompatible_connections() -> None:
    """Invalid handles and flow/tool port mismatches should return structured errors."""
    raw = build_valid_ir()
    # Unknown handle name
    raw["edges"][0]["sourceHandle"] = "nonexistent_handle"
    ir = WorkflowIR.model_validate(raw)
    result = validate_workflow_ir(ir)
    assert result.valid is False
    assert any(err.code == "INVALID_SOURCE_HANDLE" for err in result.errors)

    # Incompatible tool-out -> flow in
    tool_graph = build_sample_frontend_graph()
    tool_graph["edges"][1]["targetHandle"] = "in"
    bad_port_ir = frontend_graph_to_ir(tool_graph)
    port_result = validate_workflow_ir(bad_port_ir)
    assert port_result.valid is False
    assert any(err.code == "INCOMPATIBLE_PORTS" for err in port_result.errors)


def test_self_connection_and_duplicate_connection_detected() -> None:
    """Self-connections and duplicate connections should produce blocking errors."""
    raw = build_valid_ir()
    raw["edges"].append(
        {
            "id": "edge_self",
            "source": "node_llm_agent_2",
            "sourceHandle": "out",
            "target": "node_llm_agent_2",
            "targetHandle": "in",
        }
    )
    raw["edges"].append(
        {
            "id": "edge_dup_conn",
            "source": "node_input_1",
            "sourceHandle": "out",
            "target": "node_llm_agent_2",
            "targetHandle": "in",
        }
    )

    ir = WorkflowIR.model_validate(raw)
    result = validate_workflow_ir(ir)
    codes = {err.code for err in result.errors}
    assert result.valid is False
    assert "SELF_CONNECTION" in codes
    assert "DUPLICATE_CONNECTION" in codes


def test_missing_agent_instructions_and_warnings() -> None:
    """Missing agent instruction should error; disconnected node & missing output should warn."""
    raw = build_valid_ir()
    # Remove output node and its edge, clear agent instruction
    raw["nodes"] = raw["nodes"][:2]
    raw["edges"] = []
    raw["nodes"][1]["config"]["instruction"] = "   "

    ir = WorkflowIR.model_validate(raw)
    result = validate_workflow_ir(ir)
    error_codes = {err.code for err in result.errors}
    warning_codes = {w.code for w in result.warnings}

    assert result.valid is False
    assert "MISSING_INSTRUCTION" in error_codes
    assert "DISCONNECTED_NODE" in warning_codes
    assert "NO_OUTPUT_NODE" in warning_codes


def test_frontend_to_ir_and_round_trip_preserves_all_data() -> None:
    """Frontend -> IR -> Frontend round-trip must preserve IDs, handles, positions, configs, metadata."""
    frontend_graph = build_sample_frontend_graph()

    ir = frontend_graph_to_ir(frontend_graph)
    assert isinstance(ir, WorkflowIR)
    assert ir.schema_version == "1.0.0"
    assert ir.workflow.id == "wf_sample_001"
    assert ir.workflow.name == "Research Assistant Pipeline"
    assert len(ir.nodes) == 4
    assert len(ir.edges) == 3

    validation = validate_workflow_ir(ir)
    assert validation.valid is True
    assert validation.errors == []

    round_tripped = ir_to_frontend_graph(ir)
    assert round_tripped["workflowName"] == frontend_graph["workflowName"]
    assert round_tripped["workflowMetadata"]["id"] == "wf_sample_001"
    assert round_tripped["workflowMetadata"]["source"] == "visual"
    assert round_tripped["edges"] == frontend_graph["edges"]

    for orig_node, rt_node in zip(frontend_graph["nodes"], round_tripped["nodes"]):
        assert rt_node["id"] == orig_node["id"]
        assert rt_node["type"] == orig_node["type"]
        assert rt_node["position"] == orig_node["position"]
        assert rt_node["data"] == orig_node["data"]


def test_frontend_conversion_rejects_malformed_graph() -> None:
    """Unsupported node subtype or missing nodes list should raise WorkflowConversionError."""
    with pytest.raises(WorkflowConversionError):
        frontend_graph_to_ir({"workflowName": "Broken", "edges": []})

    bad_graph = build_sample_frontend_graph()
    bad_graph["nodes"][0]["data"]["subtype"] = "unsupported_node"
    with pytest.raises(WorkflowConversionError):
        frontend_graph_to_ir(bad_graph)


def test_validate_api_endpoint() -> None:
    """POST /api/v1/workflows/validate should return structured results and 422 on malformed JSON."""
    client = TestClient(create_app())

    valid_resp = client.post("/api/v1/workflows/validate", json=build_valid_ir())
    assert valid_resp.status_code == 200
    valid_body = valid_resp.json()
    assert valid_body["valid"] is True
    assert valid_body["errors"] == []

    invalid_logic_ir = build_valid_ir()
    invalid_logic_ir["nodes"][1]["config"]["instruction"] = ""
    logic_resp = client.post("/api/v1/workflows/validate", json=invalid_logic_ir)
    assert logic_resp.status_code == 200
    logic_body = logic_resp.json()
    assert logic_body["valid"] is False
    assert any(e["code"] == "MISSING_INSTRUCTION" for e in logic_body["errors"])

    malformed_resp = client.post(
        "/api/v1/workflows/validate",
        json={"schema_version": "1.0.0", "workflow": {"id": "x"}},
    )
    assert malformed_resp.status_code == 422
