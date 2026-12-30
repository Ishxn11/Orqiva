# Orqiva — System Architecture

Orqiva is a full-stack, multi-tenant visual workflow automation platform (similar to n8n or Zapier). Teams design directed acyclic graph (DAG) workflows on an interactive canvas, connect external APIs and AI models, and execute them asynchronously with real-time execution streaming.

## High-Level System Flow

```mermaid
flowchart LR
    Browser["Browser (React 19 + React Flow v12)"] -->|"HTTPS / Same-Origin /api"| Edge["Caddy (Prod Auto-HTTPS) / Nginx"]
    Edge -->|"/api/* (Unbuffered SSE)"| API["Express 5 REST API (Node.js)"]
    Edge -->|"Static SPA :8080"| Browser
    API --> PG["PostgreSQL (Primary Database)"]
    API -->|"Enqueue Jobs"| Redis["Redis (BullMQ + PubSub + Guards)"]
    Redis -->|"Dequeue Jobs"| Worker["BullMQ Worker (worker.js)"]
    Worker --> PG
    Worker -->|"Publish Step Events"| Redis
    Redis -->|"SSE Stream"| API
    API -->|"EventSource /api/runs/stream"| Browser
    Worker -->|"External Actions"| Ext["Gemini / Groq / OpenRouter / OpenAI / Claude / HTTP / SMTP / Slack / Discord"]
    API -->|"/metrics (Internal)"| Prom["Prometheus + Grafana"]
```

## Technology Stack

| Layer | Technologies | Role in Orqiva |
| :--- | :--- | :--- |
| **Languages** | JavaScript (ESM), SQL, HTML5, CSS3, YAML | Unified JS across client/server; parameterized PostgreSQL; Docker & CI config |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router, React Flow v12, Lucide React, GSAP | Visual DAG editor, Light/Dark `shadcn-admin` UI, custom curved-edge minimap, landing/KPI motion |
| **Backend API** | Node.js (ESM), Express 5, Zod, `pg`, `node-cron`, `nodemailer` | REST API, schema validation, DAG execution engine, scheduled & webhook triggers |
| **Database** | PostgreSQL (`schema.sql` + migrations `001`–`004`) | Multi-tenant workspaces, RBAC, workflows, runs, logs, encrypted credentials, audit logs, token tables |
| **Queue & Real-Time** | Redis (`ioredis`), BullMQ, Server-Sent Events (SSE) | Background execution queue, live execution streaming, login lockout, webhook replay guard |
| **AI Providers** | Google Gemini (`gemini-2.5-flash`), Groq (`openai/gpt-oss-20b`), OpenRouter (`openrouter/free`), OpenAI (`gpt-4o-mini`), Anthropic Claude (`claude-sonnet-5-6`) | Prompt-injection-hardened AI Action Node (native `fetch`) with text and strict JSON output modes |
| **Security** | `bcrypt`, `jsonwebtoken` (HS256), Node `crypto` (AES-256-GCM), `helmet`, `cors`, `express-rate-limit` | Salted auth, refresh token rotation, encrypted secrets, SSRF guard, HMAC webhooks |
| **Observability & QA** | Pino, Prometheus (`prom-client`), Grafana, Bull Board, Vitest, Supertest | Structured JSON logs, live metrics, queue inspection, automated integration tests |
| **DevOps & SecOps** | Docker, Docker Compose, Caddy, Nginx (`nginx-unprivileged`), GitHub Actions, Semgrep, Trivy, OWASP ZAP, SafeLine WAF | Containerized local & auto-HTTPS production stack, automated SAST/dependency/DAST CI pipeline, edge WAF testing |

## Core Subsystems

### 1. Frontend (`client/`)

* **Visual Workflow Editor (`WorkflowEditorPage.jsx`):** Built on `@xyflow/react` v12 with drag-and-drop node palette (`NodeLibrarySidebar.jsx`), live config inspector (`NodeConfigPanel.jsx`) supporting all 5 AI providers with animated apply feedback, custom semantic node cards (`WorkflowNodeCard.jsx`), curved Bézier edges colored by branch (`True` emerald, `False` rose, standard blue), a custom SVG `WorkflowMiniMap.jsx`, and a collapsible slide-up **Live Run Output Drawer**.
* **Starter Templates & Motion (`workflowTemplates.js`, `LandingPage.jsx`, `AnimatedNumber.jsx`):** 1-click pre-wired workflow templates plus GSAP scroll/hero reveals and CSS micro-interactions in `index.css`.
* **Theme System (`ThemeContext.jsx`, `theme-init.js`):** Zero-flash, CSP-safe Light/Dark mode persisted in `localStorage` with synchronized React Flow canvas and control variables.
* **Real-Time Executions (`ExecutionsPage.jsx`):** Connects to `GET /api/runs/stream` via Server-Sent Events (SSE) with 1-click run replay/retry so queued, running, completed, and failed steps appear live without polling.

### 2. Backend API & DAG Engine (`server/`)

* **Multi-Tenant RBAC:** Every workspace enforces three server-side roles stored in `workspace_members`:
  * `owner` — Assigned automatically to the workspace creator; sole role permitted to change member roles, remove admins, or delete the workspace.
  * `admin` — Manages `member` invites/removals, encrypted integrations, workspace renames, workflow deletion, and Security Audit Logs.
  * `member` — Creates, edits, activates/deactivates, executes, and inspects workflows.
* **Graph Validation & Execution (`utils/workflowValidator.js`, `engine/workflowEngine.js`, `engine/nodeExecutors.js`, `engine/aiClient.js`):** Runs DFS cycle detection to reject infinite loops before save or activation. Evaluates `If / Else` and comparison conditions, resolves `{{payload.*}}` and `{{steps.<NodeName>.*}}` template variables, executes external HTTP/messaging/AI actions across all 5 AI providers, and records every step's status and output to `execution_logs`.
* **Fail-Safe Queue & PubSub (`run.controller.js`, `pubsub.js`):** Production runs enqueue asynchronously to BullMQ (`worker.js`). Publisher events use `enableOfflineQueue: false` and a 1-second timeout so Redis downtime cannot stall execution; in local development, `triggerManualRun` falls back cleanly to inline execution if Redis is unreachable within 3 seconds.

### 3. Database Schema (`database/`)

* **Core tables (`schema.sql`):** `users`, `workspaces`, `workspace_members`, `workflows`, `workflow_nodes`, `workflow_edges`, `workflow_runs`, `execution_logs`, and `integrations`.
* **Migrations (`database/migrations/`):** Incremental SQL migrations (`001`–`004`), including `audit_logs` (`002_add_audit_logs.sql`) for workspace security events, `refresh_tokens` (`003_add_refresh_tokens.sql`) for token-family rotation and revocation, and `password_reset_tokens` (`004_add_password_reset_tokens.sql`) for single-use hashed password reset tokens.
* **Account Deletion (`DELETE /api/auth/account`):** Verifies the user's password via `bcrypt.compare`, then executes an atomic SQL transaction removing owned workspaces, memberships, and the user record before clearing the refresh cookie.

## Security Architecture

| Threat Vector | Control Implemented in Orqiva |
| :--- | :--- |
| **Password Theft** | `bcrypt` hashing with a unique cryptographically random salt embedded per password |
| **Session Hijacking & Replay** | `HS256`-pinned JWTs + 48-byte SHA-256-hashed refresh tokens rotated atomically (`FOR UPDATE`) with full family revocation on reuse detection; `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie scoped to `/api/auth` |
| **Brute Force & DoS** | Redis-backed login lockout (`loginLockout.js`), tiered `express-rate-limit` rules (`/api`, `/api/auth/*`, `/api/webhooks`), and `100kb` JSON body cap |
| **SQL Injection** | Parameterized `pg` queries (`$1, $2...`) across all controllers plus strict hardcoded allowlists (`SORT_COLUMNS`) for ordering |
| **Mass Assignment & Bad Input** | Zod middleware (`validate.middleware.js`, `schemas.js`) validates params, queries, and bodies, stripping unknown keys and blocking `role: "owner"` escalation |
| **Cross-Tenant IDOR** | All queries join `workspace_members` against `req.user.user_id` from the verified JWT |
| **Secret Exposure** | Third-party API keys (SMTP, Slack, Discord, Gemini, Groq, OpenRouter, OpenAI, Anthropic, Custom API) encrypted at rest with `AES-256-GCM` (`authTagLength: 16`) in `crypto.js` and masked in API responses (`••••9999`) |
| **SSRF (Internal Network Access)** | `ssrfGuard.js` blocks private/loopback/link-local IP ranges on outbound `HTTP Request` nodes |
| **Webhook Spoofing & Replay** | HMAC verification with `crypto.timingSafeEqual` + Redis replay guard (`webhookSecurity.js`) |
| **AI Prompt Injection** | `aiClient.js` hardens against prompt injection by wrapping untrusted workflow input in `<untrusted_workflow_input>` delimiters under a strict system prompt across all 5 AI providers, validates model IDs via `..`-safe regex, clamps output tokens and temperature, strips `__proto__`/`constructor`/`prototype` on JSON parse, and redacts API keys from errors |
| **Operational & Production Edge Exposure** | `docker-compose.prod.yml` + `Caddyfile` terminate automatic HTTPS for `orqiva.dev`, flush SSE without buffering (`flush_interval -1`), disable `ALLOW_DEV_SECRETS`, strip public ports from Postgres/Redis/API/Prometheus/Client (`ports: !reset []`), bind Grafana to `127.0.0.1`, block public `/metrics`, and fail closed (`403`) on `/admin/queues` unless credentials are configured via `crypto.timingSafeEqual` |
| **XSS & Header Hardening** | React JSX escaping, zero `dangerouslySetInnerHTML`/`eval`, `helmet()`, and non-root Nginx (`client/nginx.conf`) with strict CSP, `COOP`, `COEP`, `CORP`, `Permissions-Policy`, and `server_tokens off` |

## Testing, Observability & CI/CD

* **Automated Integration Tests (`server/tests/api.test.js`):** Vitest + Supertest suite verifying registration/login, workspace isolation, DAG cycle rejection, synchronous workflow execution, and encrypted integration secret masking.
* **Observability:** Structured JSON logs via `pino`, HTTP/app metrics scraped by **Prometheus** (`:9090`) and visualized in **Grafana** (`:3001`), plus live job monitoring via **Bull Board** (`/admin/queues`).
* **Security CI Pipeline (`.github/workflows/security.yml`):** Automated security jobs in GitHub Actions:
  1. **Semgrep SAST** — Static source code vulnerability scanning.
  2. **Trivy** — Dependency and Docker image CVE scanning.
  3. **OWASP ZAP Baseline DAST** — Live dynamic web application scanning against the containerized app (`.zap/rules.tsv`).
* **Edge WAF:** Tested locally behind **SafeLine WAF** blocking live SQLi and XSS payloads with `403`.