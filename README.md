# Orqiva

A full-stack, multi-tenant **visual workflow automation platform** built with React 19, Express 5, PostgreSQL, and Redis/BullMQ. Design branching DAG workflows on an interactive canvas, trigger them via webhooks, cron schedules, or manual JSON payloads, and watch step-by-step execution output stream live.

> For system diagrams, execution lifecycle flowcharts, and security architecture, see **[ARCHITECTURE.md](https://www.google.com/search?q=.%2FARCHITECTURE.md)**.

## Features

* **Visual DAG Workflow Editor** — React Flow v12 canvas with curved color-coded `True`/`False` branch edges, custom interactive minimap, DFS cycle detection, `Ctrl+S` save, and Light/Dark parity.
* **1-Click Starter Templates** — Launch pre-wired workflows (*Order Status Router*, *Inbound Lead Qualifier*, *Daily Ops Digest*) straight onto the canvas.
* **In-Editor Live Run Output & Replay** — Slide-up output drawer inside the canvas plus full execution history, real-time Redis Pub/Sub SSE streaming, and 1-click run replay/retry.
* **Built-In Nodes** — Manual, Webhook, and Cron Schedule triggers; `If / Else` and Comparison conditions; Gemini & OpenAI AI Prompt, HTTP Request, Slack, Discord, SMTP Email, Delay, and Log actions.
* **Multi-Tenant Workspaces & RBAC** — Isolated workspaces with `owner`, `admin`, and `member` role enforcement.
* **Defense-in-Depth Security** — Salted `bcrypt` passwords, `HS256`-pinned JWT + rotating `HttpOnly` refresh cookies with reuse detection, AES-256-GCM encrypted integration credentials, SSRF network guard, HMAC webhook verification + Redis replay protection, Zod request validation, AI prompt-injection fencing, and security audit logs.
* **Observability** — Structured `pino` logging, Prometheus `/metrics`, Grafana dashboards, and Bull Board queue inspection.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router, Lucide React, `@xyflow/react`, GSAP |
| **Backend** | Node.js (ESM), Express 5, Zod, `pg`, `bcrypt`, `jsonwebtoken`, `nodemailer`, `node-cron` |
| **Queue & Realtime** | Redis (`ioredis`), BullMQ workers, Server-Sent Events (SSE) via Redis Pub/Sub |
| **Database** | PostgreSQL (`database/schema.sql` + SQL migrations) |
| **DevOps & Security** | Docker Compose, GitHub Actions CI, Vitest + Supertest, Semgrep, Trivy, OWASP ZAP |

## Project Structure

```text
Orqiva/
├── client/             # React 19 + Vite 8 + Tailwind CSS v4 frontend
├── server/             # Express 5 API, DAG execution engine, BullMQ worker & Vitest suite
├── database/           # PostgreSQL schema and incremental SQL migrations
├── docker-compose.yml  # Full containerized stack (Client, API, Worker, Postgres, Redis, Prometheus, Grafana)
├── ARCHITECTURE.md     # System architecture, diagrams & security model
└── README.md
```

## Quick Start

### Option A: Docker Compose (Fastest — no local Postgres/Redis needed)

Make sure Docker Desktop is running, then run from the project root:

```bash
docker compose up --build
```

* **App:** `http://localhost:8080`
* **Prometheus:** `http://localhost:9090`
* **Grafana:** `http://localhost:3001`

### Option B: Local Development

#### Prerequisites

* Node.js 20+
* PostgreSQL 15+
* Redis 7+

#### 1. Initialize PostgreSQL

Create a database and apply the schema (plus any migrations in `database/`):

```bash
psql -U postgres -d your_db -f database/schema.sql
```

#### 2. Start the Backend (`http://localhost:5000`)

```bash
cd server
npm install
# Configure server/.env (DATABASE_URL, REDIS_URL, JWT_SECRET, ENCRYPTION_KEY, etc.)
npm run dev
```

#### 3. Start the Frontend (`http://localhost:5173`)

```bash
cd client
npm install
npm run dev
```

#### 4. Run Backend Tests

```bash
cd server
npm test
```

## Documentation

* **[ARCHITECTURE.md](https://www.google.com/search?q=.%2FARCHITECTURE.md)** — End-to-end architecture, execution lifecycle flowcharts, database design, and security controls.
