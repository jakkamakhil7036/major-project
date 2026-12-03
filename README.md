# ADK Studio

**ADK Studio** is a research-oriented, no-code visual development and intelligent code generation platform for multi-agent AI workflows built on **Google ADK (Agent Development Kit)** and **Google Gemini**.

## Core Architecture

Both the visual React Flow editor and the Gemini natural-language workflow generator produce a single canonical **ADK Studio Workflow IR** (Intermediate Representation). A backend compiler pipeline validates the IR and uses Jinja2 templates plus a version-pinned ADK adapter to generate standalone, executable Python applications.

See [docs/architecture.md](docs/architecture.md) and [docs/implementation-plan.md](docs/implementation-plan.md) for full details.

---

## Project Structure

```text
ADK-STUDIO/
├── frontend/               # React + Vite + Tailwind + Zustand + Axios + @xyflow/react
├── backend/                # FastAPI + Pydantic v2 + PyMongo Async + ADK Compiler
│   ├── app/
│   │   ├── api/v1/         # REST & SSE endpoints (/api/v1)
│   │   ├── core/           # Config, MongoDB connection manager, security
│   │   ├── models/         # MongoDB collections, indexes & ObjectId helpers
│   │   ├── schemas/        # Pydantic request/response & Workflow IR schemas
│   │   ├── repositories/   # Async MongoDB repository layer
│   │   ├── services/       # Business logic services
│   │   ├── workflow_engine/# IR serialization, validation & compilation
│   │   ├── ai_engine/      # Gemini NL-to-IR engine
│   │   ├── code_generator/ # Jinja2 templates & Python AST validation
│   │   ├── adk_adapter/    # Version-pinned Google ADK adapter
│   │   ├── execution/      # Isolated execution orchestration
│   │   └── monitoring/     # Structured logging & SSE streams
│   └── tests/              # Pytest test suite
├── local-runtime/          # Local CLI execution workspace
├── generated-projects/     # Compiled standalone ADK Python apps & ZIPs
├── infrastructure/         # Docker / infrastructure configuration
├── research/               # Literature review, methodology, experiments, evaluation results
├── docs/                   # Architecture, IR spec, and MongoDB docs
├── docker-compose.yml      # Local MongoDB service
└── .env.example            # Root environment template
```

---

## Windows Setup Instructions (PowerShell)

### Prerequisites

- **Node.js** (v20+ / v22 LTS) and **npm**
- **Python 3.12** (or **uv** package manager, which manages Python 3.12 automatically)
- **MongoDB 8.0+** (local Windows service, Docker Desktop, or MongoDB Atlas)
- **Git**

### 1. Configure Environment Files

From the project root in PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Edit `.env` and `backend\.env` to set `MONGODB_URL` and `MONGODB_DATABASE` (and `GEMINI_API_KEY` when using AI features in Phase 5+). Never commit `.env` files.

### 2. Start MongoDB

- **Option A (Local Windows Service):** Ensure `MongoDB` service is running on `localhost:27017`:
  ```powershell
  Get-Service MongoDB
  ```
- **Option B (Docker Compose):** Ensure Docker Desktop is running, then run:
  ```powershell
  docker compose up -d
  docker compose ps
  ```

### 3. Set Up and Run the Backend (FastAPI)

Using `uv` (recommended):

```powershell
uv venv backend\.venv --python 3.12
uv pip install --python backend\.venv\Scripts\python.exe -r backend\requirements.txt
backend\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
```

Or using standard Python `venv`:

```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Verify the backend API:
- Health Check: `http://127.0.0.1:8000/api/v1/health`
- Swagger UI: `http://127.0.0.1:8000/docs`

### 4. Set Up and Run the Frontend (React + Vite)

Open a second PowerShell terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the dashboard at `http://127.0.0.1:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 5. Run Backend Tests

From the project root:

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v
```
