# ADK Studio — MongoDB Architecture

## 1. Overview

ADK Studio uses **MongoDB** as its sole application database, accessed asynchronously from FastAPI via the **PyMongo Async API** (`pymongo.AsyncMongoClient`).

Storing validated **ADK Studio Workflow IR** documents directly as nested BSON documents eliminates relational/JSONB impedance mismatch while preserving strict schema validation through **Pydantic v2** before persistence.

## 2. Collection Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ WORKFLOWS : contains
    WORKFLOWS ||--o{ WORKFLOW_VERSIONS : snapshots
    WORKFLOWS ||--o{ EXECUTIONS : runs
    EXECUTIONS ||--o{ EXECUTION_EVENTS : emits
    WORKFLOW_TEMPLATES {
        ObjectId _id PK
        string name
        string description
        string category
        object workflow_data
        datetime created_at
    }
    USERS {
        ObjectId _id PK
        string email UK
        string password_hash
        string full_name
        datetime created_at
        datetime updated_at
    }
    PROJECTS {
        ObjectId _id PK
        ObjectId user_id FK
        string name
        string description
        datetime created_at
        datetime updated_at
    }
    WORKFLOWS {
        ObjectId _id PK
        ObjectId project_id FK
        string name
        string description
        string schema_version
        object workflow_data
        datetime created_at
        datetime updated_at
    }
    WORKFLOW_VERSIONS {
        ObjectId _id PK
        ObjectId workflow_id FK
        int version_number
        object workflow_data
        datetime created_at
    }
    EXECUTIONS {
        ObjectId _id PK
        ObjectId workflow_id FK
        string status
        datetime started_at
        datetime completed_at
        object result
    }
    EXECUTION_EVENTS {
        ObjectId _id PK
        ObjectId execution_id FK
        string event_type
        string message
        datetime timestamp
        object metadata
    }
```

## 3. Collection Structure & Document Examples

### `users`
- `_id`: `ObjectId`
- `email`: `string` (normalized lowercase, **unique index**)
- `password_hash`: `string`
- `full_name`: `string`
- `created_at`, `updated_at`: UTC `datetime`

```json
{
  "_id": "ObjectId('674f1a...')",
  "email": "researcher@example.edu",
  "password_hash": "<hashed-in-phase-3.3>",
  "full_name": "A. Researcher",
  "created_at": "2026-12-03T10:00:00Z",
  "updated_at": "2026-12-03T10:00:00Z"
}
```

### `projects`
- `_id`: `ObjectId`
- `user_id`: `ObjectId` reference to `users._id`
- `name`: `string`
- `description`: `string`
- `created_at`, `updated_at`: UTC `datetime`

### `workflows`
- `_id`: `ObjectId`
- `project_id`: `ObjectId` reference to `projects._id`
- `name`, `description`, `schema_version`: `string`
- `workflow_data`: Complete Pydantic-validated **Workflow IR** nested document
- `created_at`, `updated_at`: UTC `datetime`

### `workflow_versions`
- `_id`: `ObjectId`
- `workflow_id`: `ObjectId` reference to `workflows._id`
- `version_number`: `int`
- `workflow_data`: Immutable snapshot of validated **Workflow IR**
- `created_at`: UTC `datetime`

### `executions` & `execution_events` (Future Execution Scaffolding)
- `executions` references `workflows._id`.
- `execution_events` stores individual timestamped event documents referencing `executions._id` so execution logs never grow unbounded arrays inside `workflows` or `executions`.

### `workflow_templates`
- Stores reusable starter templates (`name`, `description`, `category`, validated `workflow_data`, `created_at`).

## 4. Index Design

| Collection | Index Name | Keys | Options |
|---|---|---|---|
| `users` | `uq_users_email` | `email: 1` | `unique=True` |
| `projects` | `idx_projects_user_id` | `user_id: 1` | — |
| `workflows` | `idx_workflows_project_id` | `project_id: 1` | — |
| `workflow_versions` | `uq_workflow_version` | `workflow_id: 1, version_number: 1` | `unique=True` |
| `executions` | `idx_executions_workflow_id` | `workflow_id: 1` | — |
| `execution_events` | `idx_execution_events_exec_ts` | `execution_id: 1, timestamp: 1` | — |
| `workflow_templates` | `idx_templates_category` | `category: 1` | — |

## 5. Relationship & Serialization Strategy

- **Internal IDs:** Stored as native BSON `ObjectId`.
- **API Serialization:** `serialize_mongo_doc()` converts `_id` -> `id` (`str`) and all nested `ObjectId` references (`user_id`, `project_id`, `workflow_id`, `execution_id`) to strings.
- **Validation Gate:** `WorkflowRepository`, `WorkflowVersionRepository`, and `WorkflowTemplateRepository` validate `workflow_data` through `WorkflowIR.model_validate()` before writing to MongoDB.
- **Transactions:** Reserved only for multi-document atomic workflows on replica sets / Atlas when genuinely required.

## 6. Environment Variables

Configure via root `.env` or `backend/.env` (never commit `.env` or credentials):

```env
MONGODB_URL=mongodb://localhost:27017
MONGODB_DATABASE=adk_studio
MONGODB_TEST_DATABASE=adk_studio_test
MONGODB_CONNECT_TIMEOUT_MS=2000
MONGODB_SERVER_SELECTION_TIMEOUT_MS=2000
```

## 7. Local MongoDB & MongoDB Atlas Setup

### Local MongoDB (Windows)
- **Option A — Windows Service:** Ensure `MongoDB Server (MongoDB)` is running on `localhost:27017` (`Get-Service MongoDB` or `mongosh --eval "db.runCommand({ ping: 1 })"`).
- **Option B — Docker Compose:** Run `docker compose up -d` using the project `docker-compose.yml` (`mongo:8.0`).

### MongoDB Atlas
1. Create a cluster in MongoDB Atlas and add your IP / database user.
2. Copy the `mongodb+srv://...` connection string into `.env`:
   ```env
   MONGODB_URL=mongodb+srv://<username>:<password>@<cluster-host>/?retryWrites=true&w=majority
   MONGODB_DATABASE=adk_studio
   ```
   (`dnspython` is included in `backend/requirements.txt` for SRV resolution.)

## 8. Database Health Checks

`GET /api/v1/health` runs `await db.command("ping")` via `MongoDBManager.check_health()`:
- Returns `status: "ok"`, `api_status: "healthy"`, `database.status: "connected"`, `database.database_name`, and `latency_ms` when reachable.
- Returns `status: "degraded"` and `database.status: "unreachable"` without crashing or leaking connection strings/credentials when MongoDB is unavailable.

## 9. Running Tests

From the project root in PowerShell:

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v
```

Integration tests in `backend/tests/test_mongodb.py` create a temporary isolated database (`adk_studio_test_<uuid>`) and drop it during teardown so your `adk_studio` database is never modified.
