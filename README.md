# Orqiva

A full-stack, multi-tenant **visual workflow automation platform** built with React 19, Express 5, PostgreSQL, and Redis/BullMQ. Design branching DAG workflows on an interactive canvas, trigger them via webhooks, cron schedules, or manual payloads, and watch step-by-step execution output stream live.

> Want the full system diagram, data flow, and security architecture? Read **[ARCHITECTURE.md](./ARCHITECTURE.md)**.

---

## Key Features

- **Visual DAG Workflow Editor** — React Flow v12 canvas with curved color-coded `True`/`False` branch edges, custom interactive minimap, DFS cycle detection, `Ctrl+S` save, and Light/Dark parity.
- **1-Click Starter Templates** — Launch pre-wired workflows (*Order Status Router*, *Inbound Lead Qualifier*, *Daily Ops Digest*) straight onto the canvas.
- **In-Editor Live Run Output & Replay** — Slide-up output drawer inside the canvas plus full execution history, real-time Redis Pub/Sub SSE streaming, and 1-click run replay.
- **Built-In Nodes** — Manual, Webhook, and Cron Schedule triggers; `If / Else` and Comparison conditions; Gemini & OpenAI AI Prompt, HTTP Request, Slack, Discord, SMTP Email, Delay, and Log actions.
- **Multi-Tenant Workspaces & RBAC** — Isolated workspaces with `owner`, `admin`, and `member` permissions.
- **Defense-in-Depth Security** — Salted `bcrypt` passwords, `HS256`-pinned JWT + rotating `HttpOnly` refresh cookies with reuse detection, AES-256-GCM encrypted integration credentials, SSRF network guard, HMAC webhook verification + Redis replay protection, Zod request validation, AI prompt-injection fencing, and security audit logs.
- **Observability** — Structured `pino` logging, Prometheus `/metrics`, Grafana dashboards, and Bull Board queue inspection.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router, Lucide React, `@xyflow/react` |
| **Backend** | Node.js (ESM), Express 5, Zod, `pg`, `bcrypt`, `jsonwebtoken`, `nodemailer`, `node-cron` |
| **Async & Realtime** | Redis (`ioredis`), BullMQ workers, Server-Sent Events (SSE) via Redis Pub/Sub |
| **Database** | PostgreSQL (`database/schema.sql` + SQL migrations) |
| **DevOps & Security** | Docker Compose, GitHub Actions CI, Vitest + Supertest, Semgrep, Trivy, OWASP ZAP |

---

## Quick Start (Local Development)

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- Redis 7+

### 1. Database Setup
Create a PostgreSQL database and apply the schema + migrations in `database/`:
```bash
psql -U postgres -d your_db -f database/schema.sql
