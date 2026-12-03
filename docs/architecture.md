# ADK Studio — System Architecture

> **ADK Studio**: A Research-Oriented No-Code Visual Development and Intelligent Code Generation Platform for Multi-Agent AI Workflows Using Google ADK.

## 1. Architectural Philosophy

ADK Studio separates **authoring**, **intermediate representation**, **validation**, **code generation**, and **execution** into distinct backend-controlled stages. Neither the React Flow visual canvas nor Gemini's natural-language generator produces Python code directly. Both converge on a single, strongly typed, versioned contract: the **ADK Studio Workflow IR**.

```text
Visual Editor (React Flow) ───────────┐
                                      ├──> ADK Studio Workflow IR (Pydantic)
Natural Language ──> Gemini Engine ───┘
                                                │
                                                ▼
                                        Validation Engine
                                    (Schema / Graph / Agent / Tool / Preflight)
                                                │
                                                ▼
                                        Workflow Compiler
                                                │
                                                ▼
                                     Python Code Generator
                                  (Jinja2 Templates + ADK Adapter)
                                                │
                                                ▼
                                      Google ADK Application
                                       /                  \
                                      ▼                    ▼
                              Local Runtime          Cloud Runtime
                             (ZIP + CLI run)     (Isolated Container + SSE)
```

## 2. Core Pipeline Layers

### 2.1 Authoring Layer (Frontend)
- **Visual Editor (`frontend/src/components/editor`, `nodes`, `panels`)**: Built with React, Vite, `@xyflow/react`, Tailwind CSS, Zustand, and Axios. Produces and consumes Workflow IR JSON without embedding Python generation logic in the browser.
- **Natural-Language Workflow Generator (`backend/app/ai_engine`)**: Uses Google Gemini with structured JSON output constrained to the Workflow IR schema, followed by strict backend Pydantic & graph validation before the graph is ever rendered or compiled.

### 2.2 ADK Studio Workflow IR (`backend/app/schemas`, `backend/app/workflow_engine`)
The canonical JSON/Pydantic representation containing:
- `schema_version` (e.g., `"1.0.0"`)
- `workflow_id`, `name`, `description`
- `nodes` (ID, typed category/subtype, label, position, configuration, input/output ports)
- `edges` (ID, source node/port, target node/port, optional routing condition)
- `tool_references` (shared or per-node tool declarations)
- `execution_config` (model defaults, timeouts, max turns/steps, runtime target)
- `metadata` (authoring source: `visual` | `ai_generated` | `hybrid`, timestamps, tags)

### 2.3 Validation Engine (`backend/app/workflow_engine`)
Multi-stage verification returning structured `errors` and `warnings` linked to node/edge IDs:
1. **Schema Validation**: Required fields, types, supported node types.
2. **Graph Validation**: Missing nodes, dangling edges, unreachable nodes, unsupported cycles, invalid port pairings.
3. **Agent Validation**: Missing instructions, unsupported models, invalid orchestration settings.
4. **Tool Validation**: Missing definitions, invalid parameter schemas.
5. **Execution Preflight**: Required environment credentials, runtime compatibility, dependencies.

### 2.4 Compiler, ADK Adapter & Code Generator (`backend/app/code_generator`, `backend/app/adk_adapter`)
- **ADK Adapter**: Isolates Google ADK SDK specifics behind a version-pinned adapter interface so new ADK releases do not require rewriting the compiler core.
- **Code Generator**: Uses Jinja2 templates to emit a standalone, human-readable Python package (`main.py`, `agent.py`, `workflow.py`, `tools.py`, `config.py`, `requirements.txt`, `.env.example`, `README.md`, `tests/`), performs Python `ast` syntax validation, supports file preview, and packages exports as ZIP archives.

### 2.5 Execution & Monitoring (`backend/app/execution`, `backend/app/monitoring`)
- **Local Runtime**: Users download the generated ZIP, configure `.env`, and execute via standard Python / ADK CLI.
- **Cloud Runtime**: Runs generated apps in isolated worker containers (never `exec()` inside the FastAPI process) with timeouts, resource limits, cancellation, and cleanup.
- **Real-Time Monitoring**: Streams structured node lifecycle events, tool calls, inputs/outputs, and errors via Server-Sent Events (SSE).

## 3. Data Persistence (MongoDB)

Managed asynchronously via the **PyMongo Async API** (`AsyncMongoClient`) storing Pydantic-validated Workflow IR documents using native BSON `ObjectId` identifiers:
- `users`: accounts and hashed credentials (unique index on `email`, never plaintext secrets)
- `projects`: workspace containers referencing `users._id`
- `workflows`: named workflows referencing `projects._id` with nested `workflow_data` (Workflow IR)
- `workflow_versions`: immutable versioned `workflow_data` snapshots with unique `(workflow_id, version_number)` compound index
- `executions`: run records referencing `workflows._id`
- `execution_events`: granular timestamped event documents referencing `executions._id` (preventing unbounded arrays)
- `workflow_templates`: reusable starter Workflow IR templates

## 4. Research Evaluation Framework (`research/`)

Supports controlled empirical measurement across:
- Natural-language-to-IR generation validity rate
- IR-to-ADK compilation success rate
- End-to-end execution success rate
- Validation precision and recall
- Authoring time, debugging time, and execution latency
