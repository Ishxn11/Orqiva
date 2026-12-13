# Orqiva — Visual Workflow Automation Platform

[[https://github.com/<GITHUB_USERNAME>/Orqiva/actions/workflows/ci.yml/badge.svg]](https://github.com/Ishxn11/Orqiva/actions/workflows/ci.yml)

**Orqiva** is a full-stack, multi-tenant visual workflow automation platform (similar to n8n / Zapier) built with React, Express, PostgreSQL, Redis, and BullMQ. Teams can design acyclic node graphs visually, encrypt third-party credentials per workspace, run workflows asynchronously across distributed workers, and watch node-by-node execution logs stream in real time.

## Architecture

```mermaid
flowchart LR
    UI["React 19 + React Flow Client"] -->|REST & Authenticated SSE| API["Express 5 API Server"]
    API -->|Parameterized SQL| PG[("PostgreSQL")]
    API -->|Enqueue Jobs| REDIS[("Redis")]
    REDIS -->|BullMQ Queue| WORKER["BullMQ Worker Pool"]
    WORKER -->|Runs & Step Logs| PG
    WORKER -->|Publish Lifecycle Events| REDIS
    REDIS -->|Workspace Pub/Sub| API
    WORKER -->|Actions| EXT["Gemini · OpenAI · Slack · Discord · SMTP · HTTP"]
```

## Key Features

- **Multi-Tenant Workspaces & RBAC:** `bcrypt` password hashing, `HS256` JWT authentication, and workspace-scoped roles (`owner`, `admin`, `member`) enforced at the middleware and SQL query level.
- **Visual DAG Workflow Editor:** Drag-and-drop React Flow canvas with DFS cycle detection, 3-state workflow lifecycle (`draft`, `active`, `inactive`), and transactional PostgreSQL saves.
- **Triggers, Conditions & Actions:**
  - **Triggers:** Manual Trigger (with JSON test payloads), Public Webhook Receiver (`/api/webhooks/:workflowId`), and `node-cron` Schedule Trigger.
  - **Conditions:** `if_else` branching (`true` / `false` handles) and `comparison` filters.
  - **Actions:** **AI Prompt** (Google Gemini & OpenAI with Text or Strict JSON output), Slack, Discord, SMTP Email, HTTP Request (with SSRF localhost blocking), Delay, and Log Message.
- **Encrypted Workspace Integrations:** Secrets (`api_key`, `webhook_url`, SMTP `pass`) are encrypted at rest using **AES-256-GCM** and masked (`••••1234`) in API responses, with live **Test Connection** verification.
- **Distributed Queue & Real-Time Streaming:** BullMQ workers (`concurrency: 5`, exponential backoff retries) process runs asynchronously while Redis Pub/Sub + authenticated Server-Sent Events (SSE) stream live status badges and step logs to `/executions`.
- **Production Hardening & CI:** `helmet`, `express-rate-limit`, Vitest + Supertest integration tests, 5-service Docker Compose stack, and GitHub Actions CI.

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router, `@xyflow/react` (React Flow v12), Lucide Icons |
| **Backend** | Node.js (ESM), Express 5, `pg` Pool, `jsonwebtoken`, `bcrypt`, `nodemailer`, `node-cron`, `helmet`, `express-rate-limit` |
| **Data & Queue** | PostgreSQL, Redis, BullMQ, `ioredis` (Queue + Pub/Sub) |
| **Testing & DevOps** | Vitest, Supertest, Oxlint, Docker Compose, Nginx, GitHub Actions |

## Quick Start

### Option A: Docker Compose (Recommended)

Runs PostgreSQL, Redis, API server, BullMQ worker, and Nginx-served React frontend with one command:

```bash
docker compose up --build -d
```

- **App:** `http://localhost:8080`
- **API:** `http://localhost:5000`
- **Scale workers horizontally:** `docker compose up -d --scale worker=3`
- **Stop stack:** `docker compose down`

### Option B: Local Development

1. **Configure environment files:**
   - Copy `server/.env.example` → `server/.env` and set your PostgreSQL credentials, `JWT_SECRET`, `ENCRYPTION_KEY` (64 hex chars), and Redis connection.
   - Copy `client/.env.example` → `client/.env` (`VITE_API_URL=http://localhost:5000`).
2. **Initialize PostgreSQL:**
   - Apply `database/schema.sql` followed by `database/migrations/001_add_workflow_status.sql`.
3. **Install dependencies & start all 3 processes:**

```bash
# Terminal 1 — API Server (port 5000)
cd server && npm install && npm run dev

# Terminal 2 — BullMQ Worker
cd server && npm run worker:dev

# Terminal 3 — React Client (port 5173)
cd client && npm install && npm run dev
```

## Testing & Linting

```bash
# Backend integration tests (Vitest + Supertest)
cd server && npm test

# Frontend lint & production build
cd client && npm run lint && npm run build
```

## Project Structure

```text
Orqiva/
├── .github/workflows/ci.yml   # GitHub Actions CI (Postgres + Vitest + Oxlint + Vite)
├── docker-compose.yml         # 5-service container stack (postgres, redis, api, worker, client)
├── database/
│   ├── schema.sql             # 10-table relational + JSONB PostgreSQL schema
│   └── migrations/            # Incremental SQL migrations
├── server/
│   ├── Dockerfile
│   ├── src/
│   │   ├── config/            # PostgreSQL pool, Redis, Pub/Sub event bus
│   │   ├── controllers/       # Auth, workspaces, workflows, runs, SSE stream, integrations
│   │   ├── engine/            # DAG executor, node executors, AI client, template resolver, cron
│   │   ├── middleware/        # JWT auth & workspace RBAC guards
│   │   ├── queues/            # BullMQ workflow queue
│   │   ├── routes/            # Express 5 API & public webhook routers
│   │   ├── utils/             # AES-256-GCM crypto, DFS workflow validator, JWT helpers
│   │   ├── server.js          # HTTP API entrypoint
│   │   └── worker.js          # Standalone BullMQ worker entrypoint
│   └── tests/                 # Supertest + Vitest API integration suite
└── client/
    ├── Dockerfile
    ├── nginx.conf             # SPA fallback config
    └── src/
        ├── components/        # React Flow node cards, library sidebar, config panel
        ├── pages/             # Auth, Workspaces, Workflows, Visual Editor, Live Executions, Integrations, Settings
        ├── services/          # API & auth clients
        └── utils/             # Node catalog & client-side DAG validator
```