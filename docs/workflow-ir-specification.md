# ADK Studio Workflow IR Specification (`v1.0.0`)

## 1. Purpose

The **ADK Studio Workflow Intermediate Representation (IR)** is the canonical, versioned, JSON-serializable contract sitting at the center of ADK Studio:

- Both the **Phase 2 React Flow Visual Editor** and future **Gemini Natural-Language Workflow Generator** (Phase 5) produce the same Workflow IR.
- The **Backend Validation Engine** evaluates Workflow IR structurally and semantically before compilation.
- Future **Code Generation** (Phase 6) and **Execution** (Phases 7–8) consume validated Workflow IR rather than raw React Flow UI state.

## 2. Top-Level JSON Structure

```json
{
  "schema_version": "1.0.0",
  "workflow": {
    "id": "wf_research_001",
    "name": "Research Assistant Workflow",
    "description": "Input -> Agent -> Output multi-agent workflow"
  },
  "nodes": [],
  "edges": [],
  "settings": {
    "execution_mode": "sequential",
    "default_model": "gemini-2.5-flash",
    "timeout_seconds": 300,
    "max_steps": 25
  },
  "metadata": {
    "source": "visual",
    "createdAt": "2026-12-03T09:00:00Z",
    "updatedAt": "2026-12-03T09:00:00Z",
    "lastSavedAt": null,
    "isDirty": false,
    "tags": []
  }
}
```

## 3. Supported Node Types & Ports

Each `WorkflowNode` specifies `category`, `subtype`, optional `ui_type` (React Flow component name), `position` (`{ x, y }`), `ports`, and `config`.

| Category | Subtypes | React Flow `ui_type` | Input Ports | Output Ports |
|---|---|---|---|---|
| `agent` | `llm_agent`, `coordinator_agent`, `specialist_agent` | `agentNode` | `in` (`flow`, left), `tools` (`tool`, bottom) | `out` (`flow`, right) |
| `tool` | `calculator`, `search_tool`, `python_function`, `custom_api_tool` | `toolNode` | — | `tool-out` (`tool`, right) |
| `control` | `sequential`, `parallel`, `conditional` | `controlNode` | `in` (`flow`, left) | `out` (`flow`, right) |
| `data` | `input` | `inputNode` | — | `out` (`flow`, right) |
| `data` | `output` | `outputNode` | `in` (`flow`, left) | — |

### Port Compatibility Rules
- `flow` output handles (`out`) may connect only to `flow` input handles (`in`).
- `tool` output handles (`tool-out`) may connect only to `tool` input handles (`tools`).

## 4. Edge Format

```json
{
  "id": "edge_input_agent",
  "source": "node_input_1",
  "sourceHandle": "out",
  "target": "node_llm_agent_2",
  "targetHandle": "in",
  "edge_type": "flow",
  "condition": null,
  "animated": true,
  "metadata": {}
}
```

`sourceHandle` / `targetHandle` (aliases for `source_handle` / `target_handle`) preserve exact React Flow port anchors.

## 5. Configuration Format (`NodeConfiguration`)

`NodeConfiguration` supports both camelCase frontend keys and Python snake_case keys, and preserves optional custom fields (`extra="allow"`):

- **Agent (`agent`)**: `agentName`, `model`, `instruction`, `temperature` (`0.0..2.0`), `description`
- **Tool (`tool`)**: `toolName`, `description`, `parameters` (`[{ name, type, description, required }]`)
- **Control (`control`)**: `controlType` (`sequential` | `parallel` | `conditional`), `routingConfig`, `maxConcurrency` (`>= 1`), `conditionExpression`
- **Data (`data`)**: `fieldName`, `dataType` (`string` | `number` | `boolean` | `json` | `array`), `description`

## 6. Validation Rules

`POST /api/v1/workflows/validate` parses payloads with `WorkflowIR` (returning HTTP `422` for malformed JSON or invalid schema types) and runs `validate_workflow_ir(ir)` returning `WorkflowValidationResult`:

### Errors (Blocking, `valid: false`)
- `EMPTY_GRAPH`: Workflow contains zero nodes.
- `DUPLICATE_NODE_ID`: Two or more nodes share the same `id`.
- `DUPLICATE_EDGE_ID`: Two or more edges share the same `id`.
- `SELF_CONNECTION`: Edge `source == target`.
- `DANGLING_EDGE`: Edge `source` or `target` does not exist in `nodes`.
- `INVALID_SOURCE_HANDLE` / `INVALID_TARGET_HANDLE`: Handle ID does not exist on the node in that direction.
- `INCOMPATIBLE_PORTS`: `flow` port connected to `tool` port (or vice versa).
- `DUPLICATE_CONNECTION`: Duplicate edge between identical `(source, source_handle, target, target_handle)`.
- `MISSING_NODE_NAME`, `MISSING_AGENT_NAME`, `MISSING_MODEL`, `MISSING_INSTRUCTION`
- `MISSING_TOOL_NAME`
- `MISSING_CONTROL_TYPE`, `MISSING_CONDITION` (for `conditional` control nodes)
- `UNCONFIGURED_INPUT`, `UNCONFIGURED_OUTPUT`

### Warnings (Non-Blocking)
- `MISSING_TOOL_DESCRIPTION`: Tool node has an empty description.
- `DISCONNECTED_NODE`: Node has zero incident edges in a multi-node workflow.
- `NO_INPUT_NODE`: Workflow has no `input` node.
- `NO_OUTPUT_NODE`: Workflow has no `output` node.

## 7. Versioning Strategy

`schema_version` follows Semantic Versioning (`MAJOR.MINOR.PATCH`, currently `"1.0.0"`):
- **PATCH**: Documentation or backwards-compatible validation clarifications.
- **MINOR**: Additive optional fields, new node subtypes, or new settings defaults without breaking existing `1.0.0` documents.
- **MAJOR**: Breaking structural changes requiring an explicit migration adapter in `backend/app/workflow_engine/`.

## 8. Frontend-to-IR Conversion

Implemented in `backend/app/workflow_engine/serializer.py`:
- `frontend_graph_to_ir(payload)` converts `{ workflowName, nodes, edges, workflowMetadata, settings }` into `WorkflowIR`, populating canonical `ports`, preserving camelCase configs, React Flow `ui_type`, extra node/edge UI metadata (`ui_metadata`, `edge.metadata`), and `workflowMetadata`.
- `ir_to_frontend_graph(ir)` performs the inverse conversion back to React Flow + Zustand format with zero data loss across round-trips.

## 9. Example Workflow JSON (`Input -> Agent -> Output`)

```json
{
  "schema_version": "1.0.0",
  "workflow": {
    "id": "wf_example_001",
    "name": "Simple Q&A Workflow",
    "description": "Single-agent question answering workflow"
  },
  "nodes": [
    {
      "id": "node_input_1",
      "category": "data",
      "subtype": "input",
      "ui_type": "inputNode",
      "label": "Input",
      "description": "User question",
      "position": { "x": 80, "y": 160 },
      "ports": [
        { "id": "out", "direction": "output", "port_type": "flow", "position": "right" }
      ],
      "config": {
        "fieldName": "user_query",
        "dataType": "string",
        "description": "Question submitted by the user."
      }
    },
    {
      "id": "node_llm_agent_2",
      "category": "agent",
      "subtype": "llm_agent",
      "ui_type": "agentNode",
      "label": "Answer Agent",
      "description": "Generates a concise factual answer",
      "position": { "x": 380, "y": 160 },
      "ports": [
        { "id": "in", "direction": "input", "port_type": "flow", "position": "left" },
        { "id": "tools", "direction": "input", "port_type": "tool", "position": "bottom" },
        { "id": "out", "direction": "output", "port_type": "flow", "position": "right" }
      ],
      "config": {
        "agentName": "answer_agent",
        "model": "gemini-2.5-flash",
        "instruction": "Answer the user question accurately and concisely.",
        "temperature": 0.3,
        "description": "Primary Q&A LLM agent"
      }
    },
    {
      "id": "node_output_3",
      "category": "data",
      "subtype": "output",
      "ui_type": "outputNode",
      "label": "Output",
      "description": "Final response",
      "position": { "x": 680, "y": 160 },
      "ports": [
        { "id": "in", "direction": "input", "port_type": "flow", "position": "left" }
      ],
      "config": {
        "fieldName": "final_answer",
        "dataType": "string",
        "description": "Final answer returned to the caller."
      }
    }
  ],
  "edges": [
    {
      "id": "edge_input_agent",
      "source": "node_input_1",
      "sourceHandle": "out",
      "target": "node_llm_agent_2",
      "targetHandle": "in",
      "edge_type": "flow",
      "animated": true
    },
    {
      "id": "edge_agent_output",
      "source": "node_llm_agent_2",
      "sourceHandle": "out",
      "target": "node_output_3",
      "targetHandle": "in",
      "edge_type": "flow",
      "animated": true
    }
  ],
  "settings": {
    "execution_mode": "sequential",
    "default_model": "gemini-2.5-flash",
    "timeout_seconds": 300,
    "max_steps": 25
  },
  "metadata": {
    "source": "visual",
    "tags": ["example"]
  }
}
```
