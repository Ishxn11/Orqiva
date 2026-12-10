# Orqiva — Visual Workflow Automation Platform

Orqiva is a full-stack, multi-tenant no-code workflow automation SaaS platform built with **React, Vite, Tailwind CSS v4, Node.js, Express 5, and PostgreSQL**.

## Key Features

- **Visual Workflow Builder**: Drag-and-drop canvas powered by React Flow (`@xyflow/react`) with Trigger, Condition (`If/Else` with `True`/`False` branches, `Comparison`), and Action (`Send Email`, `HTTP Request`, `Delay`, `Log Message`, `Send Slack`, `Send Discord`) nodes.
- **DAG Execution Engine**: Executes workflows from triggers with template variable resolution (`{{payload.field}}`), conditional branching, cycle rejection, and per-node execution logging.
- **Webhooks & Cron Scheduler**: Public `/api/webhooks/:workflowId` receiver for active workflows and a PostgreSQL-backed `node-cron` scheduler synced with `scheduled_jobs`.
- **Multi-Tenant Workspaces & RBAC**: Atomic SQL transactions for workspace creation and `owner` / `admin` / `member` role-based access control across workspaces, workflows, runs, and integrations.
- **Encrypted Integrations**: Workspace credentials (SMTP, Slack, Discord, Custom API keys) encrypted at rest with **AES-256-GCM** and masked in all API responses.
- **Execution History & Live Dashboard**: Step-by-step JSON log inspector and tenant-scoped dashboard statistics.

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router, React Flow (`@xyflow/react`), Lucide Icons
- **Backend**: Node.js (ES Modules), Express 5, `pg` Pool, JWT, `bcrypt`, `nodemailer`, `node-cron`, `helmet`, `express-rate-limit`
- **Database**: PostgreSQL (10 relational tables with `JSONB`, composite unique constraints, foreign keys, and indexes)
- **Testing**: Vitest + Supertest

## Local Setup

### 1. Database Setup (PostgreSQL)
Create a PostgreSQL database (`orqiva_db`), run `database/schema.sql`, and apply `database/migrations/001_add_workflow_status.sql`.

### 2. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Fill in DB credentials, JWT_SECRET, and ENCRYPTION_KEY in server/.env
npm run dev