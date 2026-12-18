import pool from "../config/db.js";
import { isValidBigIntId } from "../utils/validators.js";
import { createQueuedRun, executeWorkflow } from "../engine/workflowEngine.js";
import { enqueueWorkflowRun } from "../queues/workflow.queue.js";

const QUEUE_TIMEOUT_MS = 3000;

function withTimeout(promise, ms, label) {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(new Error(`${label} timed out after ${ms}ms`));
        }, ms);
    });

    return Promise.race([promise, timeoutPromise]).finally(() => {
        clearTimeout(timer);
    });
}

export async function triggerManualRun(req, res) {
    try {
        const workflowId = req.params.id;

        if (!isValidBigIntId(workflowId)) {
            return res.status(400).json({ message: "Invalid workflow ID." });
        }

        const accessCheck = await pool.query(
            `
                SELECT w.workflow_id, w.name, w.workspace_id
                FROM workflows w
                INNER JOIN workspace_members wm
                    ON wm.workspace_id = w.workspace_id
                WHERE w.workflow_id = $1 AND wm.user_id = $2
            `,
            [workflowId, req.user.user_id]
        );

        if (accessCheck.rows.length === 0) {
            return res.status(404).json({
                message: "Workflow not found or access denied."
            });
        }

        const payload =
            req.body && typeof req.body.payload === "object" && req.body.payload !== null
                ? req.body.payload
                : {};

        // Keep Vitest integration tests synchronous without requiring a separate worker process
        if (process.env.NODE_ENV === "test") {
            const { run, logs } = await executeWorkflow({
                workflowId,
                triggerPayload: payload
            });

            return res.status(201).json({
                message:
                    run.status === "completed"
                        ? "Workflow executed successfully."
                        : "Workflow execution failed.",
                run,
                logs
            });
        }

        // Production / dev path: create queued run in PostgreSQL & enqueue in Redis/BullMQ
        const queuedRun = await createQueuedRun({
            workflowId,
            triggerPayload: payload
        });

        try {
            await withTimeout(
                enqueueWorkflowRun({
                    runId: queuedRun.run_id,
                    workflowId,
                    triggerPayload: payload
                }),
                QUEUE_TIMEOUT_MS,
                "Redis queue enqueue"
            );

            return res.status(202).json({
                message: "Workflow execution queued.",
                queued: true,
                run: queuedRun,
                logs: []
            });
        } catch (queueError) {
            // Remove the orphaned queued row before falling back or returning 503
            await pool
                .query(
                    `DELETE FROM workflow_runs WHERE run_id = $1 AND status = 'queued'`,
                    [queuedRun.run_id]
                )
                .catch(() => {});

            if (process.env.NODE_ENV === "production") {
                console.error("Failed to enqueue workflow run:", queueError.message);
                return res.status(503).json({
                    message: "Execution queue is temporarily unavailable. Please try again."
                });
            }

            console.warn(
                `[Orqiva] Queue unavailable (${queueError.message}) — executing workflow #${workflowId} inline.`
            );

            const { run, logs } = await executeWorkflow({
                workflowId,
                triggerPayload: payload
            });

            return res.status(201).json({
                message:
                    run.status === "completed"
                        ? "Workflow executed successfully."
                        : "Workflow execution failed.",
                queued: false,
                run,
                logs
            });
        }
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }

        console.error("Error in triggerManualRun:", error);
        return res.status(500).json({
            message: "Internal server error while executing workflow."
        });
    }
}

export async function listRuns(req, res) {
    try {
        const { workspaceId, workflowId = "", status = "all" } = req.query;

        if (!isValidBigIntId(workspaceId)) {
            return res.status(400).json({
                message: "A valid workspaceId query parameter is required."
            });
        }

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

        if (workflowId && isValidBigIntId(String(workflowId))) {
            params.push(String(workflowId));
            conditions.push(`wr.workflow_id = $${params.length}`);
        }

        if (["queued", "running", "completed", "failed", "cancelled"].includes(status)) {
            params.push(status);
            conditions.push(`wr.status = $${params.length}`);
        }

        const query = `
            SELECT
                wr.run_id,
                wr.workflow_id,
                w.name AS workflow_name,
                wr.status,
                wr.trigger_payload,
                wr.started_at,
                wr.completed_at,
                wr.created_at,
                COUNT(el.log_id)::int AS step_count
            FROM workflow_runs wr
            INNER JOIN workflows w
                ON w.workflow_id = wr.workflow_id
            LEFT JOIN execution_logs el
                ON el.run_id = wr.run_id
            WHERE ${conditions.join(" AND ")}
            GROUP BY wr.run_id, w.name
            ORDER BY wr.created_at DESC
            LIMIT 50
        `;

        const result = await pool.query(query, params);

        return res.status(200).json({
            runs: result.rows
        });
    } catch (error) {
        console.error("Error in listRuns:", error);
        return res.status(500).json({
            message: "Internal server error while fetching execution runs."
        });
    }
}

export async function getRunById(req, res) {
    try {
        const { runId } = req.params;

        if (!isValidBigIntId(runId)) {
            return res.status(400).json({ message: "Invalid run ID." });
        }

        const runResult = await pool.query(
            `
                SELECT
                    wr.run_id,
                    wr.workflow_id,
                    w.name AS workflow_name,
                    w.workspace_id,
                    wr.status,
                    wr.trigger_payload,
                    wr.started_at,
                    wr.completed_at,
                    wr.created_at
                FROM workflow_runs wr
                INNER JOIN workflows w
                    ON w.workflow_id = wr.workflow_id
                INNER JOIN workspace_members wm
                    ON wm.workspace_id = w.workspace_id
                WHERE wr.run_id = $1 AND wm.user_id = $2
            `,
            [runId, req.user.user_id]
        );

        const run = runResult.rows[0];
        if (!run) {
            return res.status(404).json({
                message: "Execution run not found or access denied."
            });
        }

        const logsResult = await pool.query(
            `
                SELECT log_id, run_id, node_id, status, output, error_message, created_at
                FROM execution_logs
                WHERE run_id = $1
                ORDER BY log_id ASC
            `,
            [runId]
        );

        return res.status(200).json({
            run,
            logs: logsResult.rows
        });
    } catch (error) {
        console.error("Error in getRunById:", error);
        return res.status(500).json({
            message: "Internal server error while fetching execution logs."
        });
    }
}
