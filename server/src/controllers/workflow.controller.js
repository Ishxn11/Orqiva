import { syncScheduledJob } from "../engine/scheduler.js";
import pool from "../config/db.js";
import { isValidBigIntId } from "../utils/validators.js";
import { validateWorkflowPayload } from "../utils/workflowValidator.js";

const SORT_COLUMNS = {
    updated_desc: "w.updated_at DESC",
    updated_asc: "w.updated_at ASC",
    created_desc: "w.created_at DESC",
    name_asc: "w.name ASC"
};

async function getAuthorizedWorkflow(workflowId, userId, allowedRoles = ["owner", "admin", "member"]) {
    if (!isValidBigIntId(workflowId)) {
        return { errorStatus: 400, errorMessage: "Invalid workflow ID." };
    }

    const query = `
        SELECT
            w.workflow_id,
            w.workspace_id,
            w.name,
            w.description,
            w.status,
            w.is_active,
            w.created_at,
            w.updated_at,
            wm.role
        FROM workflows w
        INNER JOIN workspace_members wm
            ON wm.workspace_id = w.workspace_id
        WHERE w.workflow_id = $1
          AND wm.user_id = $2
    `;

    const result = await pool.query(query, [workflowId, userId]);
    const row = result.rows[0];

    if (!row) {
        return { errorStatus: 404, errorMessage: "Workflow not found or access denied." };
    }

    if (!allowedRoles.includes(row.role)) {
        return { errorStatus: 403, errorMessage: "You do not have permission to perform this action." };
    }

    return { workflow: row };
}

export async function listWorkflows(req, res) {
    try {
        const { workspaceId, search = "", status = "all", sort = "updated_desc" } = req.query;

        if (!isValidBigIntId(workspaceId)) {
            return res.status(400).json({
                message: "A valid workspaceId query parameter is required."
            });
        }

        // Verify user belongs to this workspace
        const memberCheck = await pool.query(
            `
                SELECT role
                FROM workspace_members
                WHERE workspace_id = $1 AND user_id = $2
            `,
            [workspaceId, req.user.user_id]
        );

        if (memberCheck.rows.length === 0) {
            return res.status(403).json({
                message: "You do not have access to this workspace."
            });
        }

        const conditions = ["w.workspace_id = $1"];
        const params = [workspaceId];

        if (typeof search === "string" && search.trim()) {
            params.push(`%${search.trim()}%`);
            conditions.push(`(w.name ILIKE $${params.length} OR COALESCE(w.description, '') ILIKE $${params.length})`);
        }

        if (["draft", "active", "inactive"].includes(status)) {
            params.push(status);
            conditions.push(`w.status = $${params.length}`);
        }

        const orderBy = SORT_COLUMNS[sort] || SORT_COLUMNS.updated_desc;

        const query = `
            SELECT
                w.workflow_id,
                w.workspace_id,
                w.name,
                w.description,
                w.status,
                w.is_active,
                w.created_at,
                w.updated_at,
                COUNT(wn.node_id)::int AS node_count
            FROM workflows w
            LEFT JOIN workflow_nodes wn
                ON wn.workflow_id = w.workflow_id
            WHERE ${conditions.join(" AND ")}
            GROUP BY w.workflow_id
            ORDER BY ${orderBy}
        `;

        const result = await pool.query(query, params);

        return res.status(200).json({
            workflows: result.rows,
            workspaceRole: memberCheck.rows[0].role
        });
    } catch (error) {
        console.error("Error in listWorkflows:", error);
        return res.status(500).json({
            message: "Internal server error while fetching workflows."
        });
    }
}

export async function createWorkflow(req, res) {
    try {
        const { workspace_id, name, description = "" } = req.body || {};

        if (!isValidBigIntId(String(workspace_id ?? ""))) {
            return res.status(400).json({
                message: "Valid workspace_id is required."
            });
        }

        if (typeof name !== "string" || name.trim().length < 1 || name.trim().length > 150) {
            return res.status(400).json({
                message: "Workflow name is required and must be at most 150 characters."
            });
        }

        // Verify user belongs to this workspace
        const memberCheck = await pool.query(
            `
                SELECT role
                FROM workspace_members
                WHERE workspace_id = $1 AND user_id = $2
            `,
            [String(workspace_id), req.user.user_id]
        );

        if (memberCheck.rows.length === 0) {
            return res.status(403).json({
                message: "You do not have access to this workspace."
            });
        }

        const cleanName = name.trim();
        const cleanDescription = typeof description === "string" ? description.trim() : "";

        const result = await pool.query(
            `
                INSERT INTO workflows (workspace_id, name, description, status, is_active)
                VALUES ($1, $2, $3, 'draft', FALSE)
                RETURNING workflow_id, workspace_id, name, description, status, is_active, created_at, updated_at
            `,
            [String(workspace_id), cleanName, cleanDescription]
        );

        return res.status(201).json({
            message: "Workflow created successfully.",
            workflow: {
                ...result.rows[0],
                node_count: 0
            }
        });
    } catch (error) {
        console.error("Error in createWorkflow:", error);
        return res.status(500).json({
            message: "Internal server error while creating workflow."
        });
    }
}

export async function getWorkflowById(req, res) {
    try {
        const auth = await getAuthorizedWorkflow(req.params.id, req.user.user_id);
        if (auth.errorStatus) {
            return res.status(auth.errorStatus).json({ message: auth.errorMessage });
        }

        const nodesResult = await pool.query(
            `
                SELECT node_id, workflow_id, node_type, node_name, node_config, position_x, position_y
                FROM workflow_nodes
                WHERE workflow_id = $1
                ORDER BY node_id ASC
            `,
            [auth.workflow.workflow_id]
        );

        const edgesResult = await pool.query(
            `
                SELECT edge_id, workflow_id, source_node, target_node, source_handle
                FROM workflow_edges
                WHERE workflow_id = $1
                ORDER BY edge_id ASC
            `,
            [auth.workflow.workflow_id]
        );

        return res.status(200).json({
            workflow: auth.workflow,
            nodes: nodesResult.rows,
            edges: edgesResult.rows
        });
    } catch (error) {
        console.error("Error in getWorkflowById:", error);
        return res.status(500).json({
            message: "Internal server error while loading workflow."
        });
    }
}

export async function updateWorkflow(req, res) {
    const auth = await getAuthorizedWorkflow(req.params.id, req.user.user_id);
    if (auth.errorStatus) {
        return res.status(auth.errorStatus).json({ message: auth.errorMessage });
    }

    const { name, description = "", nodes = [], edges = [] } = req.body || {};

    const validationErrors = validateWorkflowPayload(
        { name, nodes, edges },
        { requireTrigger: true }
    );

    if (validationErrors.length > 0) {
        return res.status(400).json({
            message: validationErrors[0],
            errors: validationErrors
        });
    }

    const workflowId = auth.workflow.workflow_id;
    const cleanName = name.trim();
    const cleanDescription = typeof description === "string" ? description.trim() : "";

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const updatedWorkflowResult = await client.query(
            `
                UPDATE workflows
                SET name = $1,
                    description = $2,
                    updated_at = NOW()
                WHERE workflow_id = $3
                RETURNING workflow_id, workspace_id, name, description, status, is_active, created_at, updated_at
            `,
            [cleanName, cleanDescription, workflowId]
        );

        // Delete edges BEFORE nodes because workflow_edges references workflow_nodes without ON DELETE CASCADE
        await client.query(
            `DELETE FROM workflow_edges WHERE workflow_id = $1`,
            [workflowId]
        );

        // Preserve historical execution logs before replacing nodes
        await client.query(
            `
                UPDATE execution_logs
                SET node_id = NULL
                WHERE node_id IN (
                    SELECT node_id FROM workflow_nodes WHERE workflow_id = $1
                )
            `,
            [workflowId]
        );

        await client.query(
            `DELETE FROM workflow_nodes WHERE workflow_id = $1`,
            [workflowId]
        );

        const idMap = new Map();
        const insertedNodes = [];

        for (const node of nodes) {
            const nodeConfigPayload = {
                subtype: node.subtype,
                description: typeof node.description === "string" ? node.description.trim() : "",
                config: node.config && typeof node.config === "object" ? node.config : {}
            };

            const nodeInsert = await client.query(
                `
                    INSERT INTO workflow_nodes (
                        workflow_id,
                        node_type,
                        node_name,
                        node_config,
                        position_x,
                        position_y
                    )
                    VALUES ($1, $2, $3, $4::jsonb, $5, $6)
                    RETURNING node_id, workflow_id, node_type, node_name, node_config, position_x, position_y
                `,
                [
                    workflowId,
                    node.node_type,
                    node.node_name.trim(),
                    JSON.stringify(nodeConfigPayload),
                    Math.round(Number(node.position_x)),
                    Math.round(Number(node.position_y))
                ]
            );

            const savedNode = nodeInsert.rows[0];
            idMap.set(String(node.id), savedNode.node_id);
            insertedNodes.push(savedNode);
        }

        const insertedEdges = [];

        for (const edge of edges) {
            const dbSource = idMap.get(String(edge.source));
            const dbTarget = idMap.get(String(edge.target));
            const sourceHandle =
                typeof edge.source_handle === "string" && edge.source_handle.trim()
                    ? edge.source_handle.trim().slice(0, 50)
                    : null;

            const edgeInsert = await client.query(
                `
                    INSERT INTO workflow_edges (workflow_id, source_node, target_node, source_handle)
                    VALUES ($1, $2, $3, $4)
                    RETURNING edge_id, workflow_id, source_node, target_node, source_handle
                `,
                [workflowId, dbSource, dbTarget, sourceHandle]
            );

            insertedEdges.push(edgeInsert.rows[0]);
        }

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Workflow saved successfully.",
            workflow: {
                ...updatedWorkflowResult.rows[0],
                role: auth.workflow.role
            },
            nodes: insertedNodes,
            edges: insertedEdges
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error in updateWorkflow:", error);
        return res.status(500).json({
            message: "Internal server error while saving workflow."
        });
    } finally {
        client.release();
    }
}

export async function deleteWorkflow(req, res) {
    try {
        const auth = await getAuthorizedWorkflow(
            req.params.id,
            req.user.user_id,
            ["owner", "admin"]
        );

        if (auth.errorStatus) {
            return res.status(auth.errorStatus).json({ message: auth.errorMessage });
        }

        await pool.query(
            `DELETE FROM workflows WHERE workflow_id = $1`,
            [auth.workflow.workflow_id]
        );

        return res.status(200).json({
            message: "Workflow deleted successfully."
        });
    } catch (error) {
        console.error("Error in deleteWorkflow:", error);
        return res.status(500).json({
            message: "Internal server error while deleting workflow."
        });
    }
}

export async function activateWorkflow(req, res) {
    try {
        const auth = await getAuthorizedWorkflow(req.params.id, req.user.user_id);
        if (auth.errorStatus) {
            return res.status(auth.errorStatus).json({ message: auth.errorMessage });
        }

        const workflowId = auth.workflow.workflow_id;

        const nodesResult = await pool.query(
            `
                SELECT node_id, node_type, node_name, node_config, position_x, position_y
                FROM workflow_nodes
                WHERE workflow_id = $1
            `,
            [workflowId]
        );

        const edgesResult = await pool.query(
            `
                SELECT source_node, target_node, source_handle
                FROM workflow_edges
                WHERE workflow_id = $1
            `,
            [workflowId]
        );

        const formattedNodes = nodesResult.rows.map((n) => ({
            id: n.node_id,
            node_type: n.node_type,
            node_name: n.node_name,
            subtype: n.node_config?.subtype,
            config: n.node_config?.config || {},
            position_x: n.position_x,
            position_y: n.position_y
        }));

        const formattedEdges = edgesResult.rows.map((e) => ({
            source: e.source_node,
            target: e.target_node,
            source_handle: e.source_handle
        }));

        const validationErrors = validateWorkflowPayload(
            {
                name: auth.workflow.name,
                nodes: formattedNodes,
                edges: formattedEdges
            },
            { requireTrigger: true }
        );

        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: `Cannot activate workflow: ${validationErrors[0]}`,
                errors: validationErrors
            });
        }

        const updated = await pool.query(
            `
                UPDATE workflows
                SET status = 'active',
                    is_active = TRUE,
                    updated_at = NOW()
                WHERE workflow_id = $1
                RETURNING workflow_id, workspace_id, name, description, status, is_active, created_at, updated_at
            `,
            [workflowId]
        );

        return res.status(200).json({
            message: "Workflow activated.",
            workflow: updated.rows[0]
        });
    } catch (error) {
        console.error("Error in activateWorkflow:", error);
        return res.status(500).json({
            message: "Internal server error while activating workflow."
        });
    }
}

export async function deactivateWorkflow(req, res) {
    try {
        const auth = await getAuthorizedWorkflow(req.params.id, req.user.user_id);
        if (auth.errorStatus) {
            return res.status(auth.errorStatus).json({ message: auth.errorMessage });
        }

        const updated = await pool.query(
            `
                UPDATE workflows
                SET status = 'inactive',
                    is_active = FALSE,
                    updated_at = NOW()
                WHERE workflow_id = $1
                RETURNING workflow_id, workspace_id, name, description, status, is_active, created_at, updated_at
            `,
            [auth.workflow.workflow_id]
        );

        return res.status(200).json({
            message: "Workflow deactivated.",
            workflow: updated.rows[0]
        });
    } catch (error) {
        console.error("Error in deactivateWorkflow:", error);
        return res.status(500).json({
            message: "Internal server error while deactivating workflow."
        });
    }
}