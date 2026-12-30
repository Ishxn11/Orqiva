<div align="center">

# ⚡ Orqiva

### Design it visually. Trigger it anywhere. Watch it run live.

A full-stack, multi-tenant **visual workflow automation platform** with branching DAG workflows, five AI providers and real-time execution streaming.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7+-DC382D?logo=redis&logoColor=white)
![BullMQ](https://img.shields.io/badge/Queue-BullMQ-E34F26)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

[Quick Start](#-quick-start) · [Screenshots](#-screenshots) · [Features](#-features) · [How It Works](#-how-it-works) · [Security](#-security) · [Architecture](./ARCHITECTURE.md)

</div>

![Orqiva visual workflow editor with a branching lead qualification workflow](./docs/screenshots/editor.png)

---

## 💡 What is Orqiva?

Orqiva lets you build automations by **connecting nodes on a canvas** instead of writing glue code. Start a workflow from a webhook, a cron schedule or a manual JSON payload, branch on conditions, call an AI model, send the result to Slack, Discord or email, and follow every step as it executes.

For example:

```mermaid
flowchart LR
    A([Webhook]) --> B[AI Prompt]
    B --> C{If / Else}
    C -- True --> D[Slack]
    C -- False --> E[Log]
```

## 📸 Screenshots

<table>
<tr>
<td width="50%" valign="top">
<img src="./docs/screenshots/run-output.png" alt="Live run output">
<p align="center"><b>Live run output</b><br>Step-by-step results inside the editor</p>
</td>
<td width="50%" valign="top">
<img src="./docs/screenshots/ai-node.png" alt="AI Prompt node">
<p align="center"><b>AI Prompt node</b><br>Choose provider, model, format and prompt</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="./docs/screenshots/executions.png" alt="Execution history">
<p align="center"><b>Execution history</b><br>Inspect payloads and replay runs</p>
</td>
<td width="50%" valign="top">
<img src="./docs/screenshots/bull-board.png" alt="Queue inspection">
<p align="center"><b>Queue inspection</b><br>BullMQ jobs in Bull Board</p>
</td>
</tr>
</table>

<p align="center">
<img src="./docs/screenshots/landing.png" alt="Orqiva landing page"><br>
<b>Landing page with interactive demo</b>
</p>

## ✨ Features

### 🎨 Visual workflow editor
- **React Flow v12 canvas** with curved, color-coded `True` / `False` branches
- **Cycle detection** (DFS) that keeps every workflow a valid DAG
- Custom interactive minimap, animated node inspector, `Ctrl+S` to save
- Light and Dark themes with full parity

### 🚀 One-click starter templates
*Order Status Router* · *Inbound Lead Qualifier* · *Daily Ops Digest*

### 📡 Live execution and replay
- Slide-up output drawer right inside the editor
- Real-time streaming over **Server-Sent Events** and Redis Pub/Sub
- Full execution history with one-click **replay / retry**

### 🧩 Built-in nodes

| Category | Nodes |
| --- | --- |
| **Triggers** | Manual, Webhook, Cron Schedule |
| **Logic** | If / Else, Comparison |
| **AI** | AI Prompt (text or strict JSON mode) |
| **Actions** | HTTP Request, Slack, Discord, SMTP Email, Delay, Log |

### 🤖 Bring your own AI key
**Google Gemini · Groq · OpenRouter · OpenAI · Anthropic Claude**

Credentials are encrypted at rest, and providers are called with native `fetch`.

### 👥 Teams and workspaces
Isolated multi-tenant workspaces with `owner`, `admin` and `member` roles.

## 🏗 How It Works

```mermaid
flowchart LR
    UI[React 19 Client] -->|REST| API[Express 5 API]
    T([Webhook / Cron / Manual]) --> API
    API --> DB[(PostgreSQL)]
    API -->|enqueue| Q[(Redis + BullMQ)]
    Q --> W[Worker: DAG Engine]
    W --> DB
    W -->|AI and actions| X[External Services]
    W -->|Pub/Sub events| Q
    Q -.-> API
    API -.->|SSE live output| UI
```

Executions run in **BullMQ workers**, separate from the API, and progress is streamed back to the browser as it happens. See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full lifecycle and database design.

## 🔐 Security

Orqiva is built with defense in depth:

| Area | Protection |
| --- | --- |
| **Passwords** | Salted `bcrypt` hashing |
| **Sessions** | `HS256`-pinned JWT, rotating `HttpOnly` refresh cookies, reuse detection |
| **Secrets** | `AES-256-GCM` encryption for integration credentials |
| **Outbound requests** | SSRF network guard |
| **Webhooks** | HMAC verification and Redis-backed replay protection |
| **Input** | Zod request validation |
| **AI** | Prompt-injection fencing |
| **Auditing** | Security audit logs |

## 📊 Observability

Structured `pino` logging · Prometheus `/metrics` · Grafana dashboards · Bull Board queue inspection

## 🛠 Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router, Lucide React, `@xyflow/react`, GSAP |
| **Backend** | Node.js (ESM), Express 5, Zod, `pg`, `bcrypt`, `jsonwebtoken`, `nodemailer`, `node-cron` |
| **Queue & Realtime** | Redis (`ioredis`), BullMQ, SSE via Redis Pub/Sub |
| **Database** | PostgreSQL (`database/schema.sql` + SQL migrations) |
| **DevOps** | Docker Compose, Caddy (auto-HTTPS), GitHub Actions CI |
| **Testing & Scanning** | Vitest, Supertest, Semgrep, Trivy, OWASP ZAP |

## 🚀 Quick Start

### Option A: Docker Compose (recommended)

No local Postgres or Redis needed. Start Docker Desktop, then run from the project root:

```bash
docker compose up --build
```

| Service | URL |
| --- | --- |
| **App** | http://localhost:8080 |
| **Prometheus** | http://localhost:9090 |
| **Grafana** | http://localhost:3001 |

### Option B: Local development

**Prerequisites:** Node.js 20+, PostgreSQL 15+, Redis 7+

**1. Initialize the database** (then apply any migrations in `database/`)

```bash
psql -U postgres -d your_db -f database/schema.sql
```

**2. Start the backend** at `http://localhost:5000`

```bash
cd server
npm install
# Configure server/.env (DATABASE_URL, REDIS_URL, JWT_SECRET, ENCRYPTION_KEY, etc.)
npm run dev
```

**3. Start the frontend** at `http://localhost:5173` (new terminal, from the project root)

```bash
cd client
npm install
npm run dev
```

**Run the backend tests** (from the project root)

```bash
cd server
npm test
```

### Option C: Production (VPS + auto-HTTPS)

1. Point your domain's `A` record to your Linux VPS.
2. Copy `.env.prod.example` to `.env.prod` and fill it with freshly generated secrets.
3. Launch:

```bash
docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

## 📁 Project Structure

```text
Orqiva/
├── client/                  # React 19 + Vite 8 + Tailwind CSS v4 frontend
├── server/                  # Express 5 API, DAG engine, BullMQ worker, Vitest suite
├── database/                # PostgreSQL schema and SQL migrations
├── docker-compose.yml       # Local stack: client, API, worker, Postgres, Redis, monitoring
├── docker-compose.prod.yml  # Production override: Caddy, internal-only services, strict secrets
├── Caddyfile                # Reverse proxy: HTTPS, www redirect, unbuffered SSE
├── .env.prod.example        # Production environment template
├── ARCHITECTURE.md          # Architecture, diagrams and security model
└── README.md
```

---

<div align="center">

**If you find Orqiva useful, consider giving it a ⭐**

</div>
