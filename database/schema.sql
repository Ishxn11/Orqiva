-- =========================================
-- ORQIVA DATABASE SCHEMA
-- PostgreSQL 19
-- Main Database: orqiva_db
-- =========================================

-- 1. USERS
CREATE TABLE users (
    user_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. WORKSPACES
CREATE TABLE workspaces (
    workspace_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES users(user_id),
    workspace_name VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. WORKSPACE MEMBERS
CREATE TABLE workspace_members (
    membership_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workspace_id BIGINT NOT NULL REFERENCES workspaces(workspace_id)
        ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(user_id)
        ON DELETE CASCADE,
    role VARCHAR(30) NOT NULL DEFAULT 'member',
    UNIQUE(workspace_id, user_id)
);

-- 4. WORKFLOWS
CREATE TABLE workflows (
    workflow_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workspace_id BIGINT NOT NULL REFERENCES workspaces(workspace_id)
        ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. WORKFLOW NODES
CREATE TABLE workflow_nodes (
    node_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workflow_id BIGINT NOT NULL REFERENCES workflows(workflow_id)
        ON DELETE CASCADE,
    node_type VARCHAR(30) NOT NULL
        CHECK (node_type IN ('trigger', 'condition', 'action')),
    node_name VARCHAR(100) NOT NULL,
    node_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    position_x INTEGER DEFAULT 0,
    position_y INTEGER DEFAULT 0
);

-- 6. WORKFLOW EDGES
CREATE TABLE workflow_edges (
    edge_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workflow_id BIGINT NOT NULL REFERENCES workflows(workflow_id)
        ON DELETE CASCADE,
    source_node BIGINT NOT NULL REFERENCES workflow_nodes(node_id),
    target_node BIGINT NOT NULL REFERENCES workflow_nodes(node_id),
    source_handle VARCHAR(50),
    CHECK (source_node <> target_node),
    UNIQUE(workflow_id, source_node, target_node)
);

-- 7. WORKFLOW EXECUTION RUNS
CREATE TABLE workflow_runs (
    run_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workflow_id BIGINT NOT NULL REFERENCES workflows(workflow_id)
        ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'queued'
        CHECK (status IN (
            'queued',
            'running',
            'completed',
            'failed',
            'cancelled'
        )),
    trigger_payload JSONB DEFAULT '{}'::jsonb,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. EXECUTION LOGS
CREATE TABLE execution_logs (
    log_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id BIGINT NOT NULL REFERENCES workflow_runs(run_id)
        ON DELETE CASCADE,
    node_id BIGINT REFERENCES workflow_nodes(node_id),
    status VARCHAR(20) NOT NULL,
    output JSONB,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. INTEGRATIONS
CREATE TABLE integrations (
    integration_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workspace_id BIGINT NOT NULL REFERENCES workspaces(workspace_id)
        ON DELETE CASCADE,
    provider VARCHAR(100) NOT NULL,
    connection_status VARCHAR(20) DEFAULT 'disconnected',
    credentials JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. SCHEDULED JOBS
CREATE TABLE scheduled_jobs (
    job_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workflow_id BIGINT NOT NULL REFERENCES workflows(workflow_id)
        ON DELETE CASCADE,
    cron_expression VARCHAR(100) NOT NULL,
    is_enabled BOOLEAN DEFAULT TRUE,
    next_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =========================================
-- INDEXES
-- =========================================

CREATE INDEX idx_workflows_workspace
ON workflows(workspace_id);

CREATE INDEX idx_nodes_workflow
ON workflow_nodes(workflow_id);

CREATE INDEX idx_edges_workflow
ON workflow_edges(workflow_id);

CREATE INDEX idx_runs_workflow
ON workflow_runs(workflow_id);

CREATE INDEX idx_runs_status
ON workflow_runs(status);

CREATE INDEX idx_logs_run
ON execution_logs(run_id);

CREATE INDEX idx_scheduled_jobs_next_run
ON scheduled_jobs(next_run_at)
WHERE is_enabled = TRUE;
