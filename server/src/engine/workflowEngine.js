import pool from "../config/db.js";
import { publishRunEvent } from "../config/pubsub.js";
import { executeNode } from "./nodeExecutors.js";

export async function createQueuedRun({ workflowId, triggerPayload = {} }) {
    const wfMeta = await pool.query(
        `SELECT workspace_id FROM workflows WHERE workflow_id = $1`,
        [workflowId]
    );
    const workspaceId = wfMeta.rows[0]?.workspace_id || null;

    const triggerCheck = await pool.query(
        `
            SELECT node_id
            FROM workflow_nodes
            WHERE workflow_id = $1 AND node_type = 'trigger'
            LIMIT 1
        `,
        [workflowId]
    );

    if (triggerCheck.rows.length === 0) {
        const error = new Error("Workflow has no Trigger node to start execution.");
        error.statusCode = 400;
        throw error;
    }

    const result = await pool.query(
        `
            INSERT INTO workflow_runs (workflow_id, status, trigger_payload)
            VALUES ($1, 'queued', $2::jsonb)
            RETURNING run_id, workflow_id, status, trigger_payload, started_at, completed_at, created_at
        `,
        [workflowId, JSON.stringify(triggerPayload)]
    );

    const run = result.rows[0];

    await publishRunEvent(workspaceId, {
        type: "run:queued",
        runId: String(run.run_id),
        workflowId: String(run.workflow_id),
        status: run.status,
        run
    });

    return run;
}

export async function executeWorkflow({
    workflowId,
    triggerPayload = {},
    triggerSubtype = null,
    existingRunId = null
}) {
    const wfMeta = await pool.query(
        `SELECT workspace_id FROM workflows WHERE workflow_id = $1`,
        [workflowId]
    );
    const workspaceId = wfMeta.rows[0]?.workspace_id || null;

    const nodesResult = await pool.query(
        `
            SELECT node_id, workflow_id, node_type, node_name, node_config, position_x, position_y
            FROM workflow_nodes
            WHERE workflow_id = $1
            ORDER BY node_id ASC
        `,
        [workflowId]
    );

    const edgesResult = await pool.query(
        `
            SELECT edge_id, workflow_id, source_node, target_node, source_handle
            FROM workflow_edges
            WHERE workflow_id = $1
            ORDER BY edge_id ASC
        `,
        [workflowId]
    );

    const nodes = nodesResult.rows;
    const edges = edgesResult.rows;

    const triggerNode =
        (triggerSubtype &&
            nodes.find(
                (n) =>
                    n.node_type === "trigger" &&
                    n.node_config?.subtype === triggerSubtype
            )) ||
        nodes.find((n) => n.node_type === "trigger");

    if (!triggerNode) {
        const error = new Error("Workflow has no Trigger node to start execution.");
        error.statusCode = 400;
        throw error;
    }

    // Either transition an existing queued run to 'running', or create a new running row
    let run;
    if (existingRunId) {
        const runUpdate = await pool.query(
            `
                UPDATE workflow_runs
                SET status = 'running',
                    started_at = NOW()
                WHERE run_id = $1
                RETURNING run_id, workflow_id, status, trigger_payload, started_at, completed_at, created_at
            `,
            [existingRunId]
        );
        run = runUpdate.rows[0];
        if (!run) {
            throw new Error(`Queued run ${existingRunId} not found.`);
        }
    } else {
        const runInsert = await pool.query(
            `
                INSERT INTO workflow_runs (workflow_id, status, trigger_payload, started_at)
                VALUES ($1, 'running', $2::jsonb, NOW())
                RETURNING run_id, workflow_id, status, trigger_payload, started_at, completed_at, created_at
            `,
            [workflowId, JSON.stringify(triggerPayload)]
        );
        run = runInsert.rows[0];
    }

    await publishRunEvent(workspaceId, {
        type: "run:started",
        runId: String(run.run_id),
        workflowId: String(run.workflow_id),
        status: run.status,
        startedAt: run.started_at
    });

    const logs = [];
    const nodeMap = new Map(nodes.map((n) => [String(n.node_id), n]));
    const outgoingEdges = new Map();

    for (const edge of edges) {
        const src = String(edge.source_node);
        if (!outgoingEdges.has(src)) {
            outgoingEdges.set(src, []);
        }
        outgoingEdges.get(src).push(edge);
    }

    const context = {
        workspaceId,
        payload: triggerPayload,
        steps: {}
    };

    const queue = [String(triggerNode.node_id)];
    const visited = new Set();
    let failed = false;

    while (queue.length > 0) {
        const currentId = queue.shift();
        if (visited.has(currentId)) continue;
        visited.add(currentId);

        const node = nodeMap.get(currentId);
        if (!node) continue;

        const subtype = node.node_config?.subtype || "unknown";

        try {
            const output = await executeNode(node, context);

            context.steps[node.node_name] = output;
            context.steps[currentId] = output;

            const logInsert = await pool.query(
                `
                    INSERT INTO execution_logs (run_id, node_id, status, output, error_message)
                    VALUES ($1, $2, 'completed', $3::jsonb, NULL)
                    RETURNING log_id, run_id, node_id, status, output, error_message, created_at
                `,
                [
                    run.run_id,
                    node.node_id,
                    JSON.stringify({
                        node_name: node.node_name,
                        node_type: node.node_type,
                        subtype,
                        result: output
                    })
                ]
            );

            const createdLog = logInsert.rows[0];
            logs.push(createdLog);

            await publishRunEvent(workspaceId, {
                type: "node:completed",
                runId: String(run.run_id),
                workflowId: String(run.workflow_id),
                nodeId: String(node.node_id),
                nodeName: node.node_name,
                log: createdLog
            });

            const nextEdges = outgoingEdges.get(currentId) || [];
            for (const edge of nextEdges) {
                if (subtype === "if_else") {
                    const expectedHandle = output.matched ? "true" : "false";
                    if (edge.source_handle && edge.source_handle !== expectedHandle) {
                        continue;
                    }
                } else if (subtype === "comparison" && !output.matched) {
                    continue;
                }
                queue.push(String(edge.target_node));
            }
        } catch (stepError) {
            failed = true;

            const logInsert = await pool.query(
                `
                    INSERT INTO execution_logs (run_id, node_id, status, output, error_message)
                    VALUES ($1, $2, 'failed', $3::jsonb, $4)
                    RETURNING log_id, run_id, node_id, status, output, error_message, created_at
                `,
                [
                    run.run_id,
                    node.node_id,
                    JSON.stringify({
                        node_name: node.node_name,
                        node_type: node.node_type,
                        subtype
                    }),
                    stepError.message || "Node execution failed."
                ]
            );

            const failedLog = logInsert.rows[0];
            logs.push(failedLog);

            await publishRunEvent(workspaceId, {
                type: "node:failed",
                runId: String(run.run_id),
                workflowId: String(run.workflow_id),
                nodeId: String(node.node_id),
                nodeName: node.node_name,
                error: failedLog.error_message,
                log: failedLog
            });

            break;
        }
    }

    const finalStatus = failed ? "failed" : "completed";
    const runUpdate = await pool.query(
        `
            UPDATE workflow_runs
            SET status = $1,
                completed_at = NOW()
            WHERE run_id = $2
            RETURNING run_id, workflow_id, status, trigger_payload, started_at, completed_at, created_at
        `,
        [finalStatus, run.run_id]
    );

    run = runUpdate.rows[0];

    await publishRunEvent(workspaceId, {
        type: failed ? "run:failed" : "run:completed",
        runId: String(run.run_id),
        workflowId: String(run.workflow_id),
        status: run.status,
        completedAt: run.completed_at
    });

    return { run, logs };
}