# Orqiva — System Architecture

Orqiva is a full-stack, multi-tenant visual workflow automation platform (similar to n8n or Zapier). Teams design directed acyclic graph (DAG) workflows on an interactive canvas, connect external APIs and AI models, and execute them asynchronously with real-time execution streaming.

## High-Level System Flow

```mermaid
flowchart LR
    Browser["Browser (React 19 + React Flow v12)"] -->|HTTPS / Same-Origin /api| Nginx["Nginx (Unprivileged Reverse Proxy)"]
    Nginx -->|/api/*| API["Express 5 REST API (Node.js)"]
    Nginx -->|Static SPA| Browser
    API --> PG["PostgreSQL (Primary Database)"]
    API -->|Enqueue Jobs| Redis["Redis (BullMQ + PubSub + Guards)"]
    Redis -->|Dequeue Jobs| Worker["BullMQ Worker (worker.js)"]
    Worker --> PG
    Worker -->|Publish Step Events| Redis
    Redis -->|SSE Stream| API
    API -->|EventSource /api/runs/stream| Browser
    Worker -->|External Actions| Ext["Gemini / OpenAI / HTTP / SMTP / Slack / Discord"]
    API -->|/metrics| Prom["Prometheus + Grafana"]
```

## Technology Stack

| Layer | Technologies | Role in Orqiva |
| :--- | :--- | :--- |
| **Languages** | JavaScript (ESM), SQL, HTML5, CSS3, YAML | Unified JS across client/server; parameterized PostgreSQL; Docker & CI config |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router, React Flow v12, Lucide React | Visual DAG editor, Light/Dark `shadcn-admin` UI, custom curved-edge minimap |
| **Backend API** | Node.js (ESM), Express 5, Zod, `pg`, `node-cron`, `nodemailer` | REST API, schema validation, DAG execution engine, scheduled & webhook triggers |
| **Database** | PostgreSQL (`schema.sql` + migrations `001`–`003`) | Multi-tenant workspaces, RBAC, workflows, runs, logs, encrypted credentials, audit logs |
| **Queue & Real-Time** | Redis (`ioredis`), BullMQ, Server-Sent Events (SSE) | Background execution queue, live execution streaming, login lockout, webhook replay guard |
| **AI Providers** | Google Gemini (`gemini-2.5-flash`), OpenAI (`gpt-4o-mini`) | Prompt-injection-hardened AI Action Node with text and strict JSON output modes |
| **Security** | `bcrypt`, `jsonwebtoken` (HS256), Node `crypto` (AES-256-GCM), `helmet`, `cors`, `express-rate-limit` | Salted auth, refresh token rotation, encrypted secrets, SSRF guard, HMAC webhooks |
| **Observability & QA** | Pino, Prometheus (`prom-client`), Grafana, Bull Board, Vitest, Supertest | Structured JSON logs, live metrics, queue inspection, automated integration tests |
| **DevOps & SecOps** | Docker, Docker Compose, Nginx (`nginx-unprivileged`), GitHub Actions, Semgrep, Trivy, OWASP ZAP, SafeLine WAF | Containerized stack, automated SAST/dependency/DAST CI pipeline, edge WAF testing |

## Core Subsystems

### 1. Frontend (`client/`)

* **Visual Workflow Editor (`WorkflowEditorPage.jsx`):** Built on `@xyflow/react` v12 with drag-and-drop node palette (`NodeLibrarySidebar.jsx`), live config inspector (`NodeConfigPanel.jsx`), custom semantic node cards (`WorkflowNodeCard.jsx`) with live config previews, curved Bézier edges colored by branch (`True` emerald, `False` rose, standard blue), and a custom SVG `WorkflowMiniMap.jsx` that renders both nodes and edges with click-to-pan navigation.
* **Theme System (`ThemeContext.jsx`, `theme-init.js`):** Zero-flash, CSP-safe Light/Dark mode persisted in `localStorage` with synchronized React Flow canvas and control variables.
* **Real-Time Executions (`ExecutionsPage.jsx`):** Connects to `GET /api/runs/stream` via Server-Sent Events (SSE) so queued, running, completed, and failed steps appear live without polling.

### 2. Backend API & DAG Engine (`server/`)

* **Multi-Tenant RBAC:** Every workspace enforces three server-side roles stored in `workspace_members`:
  * `owner` — Assigned automatically to the workspace creator; sole role permitted to change member roles, remove admins, or delete the workspace.
  * `admin` — Manages `member` invites/removals, encrypted integrations, workspace renames, workflow deletion, and Security Audit Logs.
  * `member` — Creates, edits, activates/deactivates, executes, and inspects workflows.
* **Graph Validation & Execution (`workflowValidator.js`, `workflowEngine.js`):** Runs DFS cycle detection to reject infinite loops before save or activation. Evaluates `If / Else` and comparison conditions, resolves `{{payload.*}}` and `{{steps.<NodeName>.*}}` template variables, and records every step's status and output to `execution_logs`.
* **Fail-Safe Queue & PubSub (`run.controller.js`, `pubsub.js`):** Production runs enqueue asynchronously to BullMQ (`worker.js`). Publisher events use `enableOfflineQueue: false` and a 1-second timeout so Redis downtime cannot stall execution; in local development, `triggerManualRun` falls back cleanly to inline execution if Redis is unreachable within 3 seconds.

### 3. Database Schema (`database/`)

* **Core tables (`schema.sql`):** `users`, `workspaces`, `workspace_members`, `workflows`, `workflow_nodes`, `workflow_edges`, `workflow_runs`, `execution_logs`, and `integrations`.
* **Migrations (`database/migrations/`):** Adds `audit_logs` (`002_add_audit_logs.sql`) for workspace security events and `refresh_tokens` (`003_add_refresh_tokens.sql`) for token-family rotation and revocation.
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
| **Secret Exposure** | Third-party API keys encrypted at rest with `AES-256-GCM` (`authTagLength: 16`) and masked in API responses (`••••9999`) |
| **SSRF (Internal Network Access)** | `ssrfGuard.js` blocks private/loopback/link-local IP ranges on outbound `HTTP Request` nodes |
| **Webhook Spoofing & Replay** | HMAC verification with `crypto.timingSafeEqual` + Redis replay guard (`webhookSecurity.js`) |
| **AI Prompt Injection** | `aiClient.js` wraps untrusted workflow input in `<untrusted_workflow_input>` fences under a non-overridable system policy, validates model names via regex, caps prompt/output tokens and temperature, strips `__proto__`/`constructor`/`prototype` on JSON parse, and redacts API keys from errors |
| **Operational Exposure** | `/admin/queues` (Bull Board) and `/metrics` (Prometheus) fail closed (`403`) in production unless credentials/tokens are configured, using `crypto.timingSafeEqual` |
| **XSS & Header Hardening** | React JSX escaping, zero `dangerouslySetInnerHTML`/`eval`, `helmet()`, and non-root Nginx (`client/nginx.conf`) with strict CSP, `COOP`, `COEP`, `CORP`, `Permissions-Policy`, and `server_tokens off` |

## Testing, Observability & CI/CD

* **Automated Integration Tests (`server/tests/api.test.js`):** Vitest + Supertest suite verifying registration/login, workspace isolation, DAG cycle rejection, synchronous workflow execution, and encrypted integration secret masking.
* **Observability:** Structured JSON logs via `pino`, HTTP/app metrics scraped by **Prometheus** (`:9090`) and visualized in **Grafana** (`:3001`), plus live job monitoring via **Bull Board** (`/admin/queues`).
* **Security CI Pipeline (`.github/workflows/security.yml`):** Every push runs three automated security jobs:
  1. **Semgrep SAST** — Static source code vulnerability scanning.
  2. **Trivy** — Dependency and Docker image CVE scanning.
  3. **OWASP ZAP Baseline DAST** — Live dynamic web application scanning against the containerized app (`.zap/rules.tsv`).
* **Edge WAF:** Tested locally behind **SafeLine WAF** blocking live SQLi and XSS payloads with `403`.
