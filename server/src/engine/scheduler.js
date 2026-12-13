import cron from "node-cron";
import pool from "../config/db.js";
import { executeWorkflow } from "./workflowEngine.js";
import { createQueuedRun } from "./workflowEngine.js";
import { enqueueWorkflowRun } from "../queues/workflow.queue.js";

const activeTasks = new Map();

function stopInMemoryTask(workflowId) {
    const key = String(workflowId);
    const existing = activeTasks.get(key);
    if (existing) {
        existing.stop();
        activeTasks.delete(key);
    }
}

function registerInMemoryTask(workflowId, cronExpression, timezone = "UTC") {
    const key = String(workflowId);
    stopInMemoryTask(key);

    if (!cron.validate(cronExpression)) {
        console.warn(`Invalid cron expression "${cronExpression}" for workflow ${key}`);
        return;
    }

    const task = cron.schedule(
        cronExpression,
        async () => {
            try {
                console.log(`[Scheduler] Running scheduled workflow ${key}`);
                const triggerPayload = {
    scheduledAt: new Date().toISOString(),
    cron: cronExpression
};
const run = await createQueuedRun({ workflowId: key, triggerPayload });
await enqueueWorkflowRun({
    runId: run.run_id,
    workflowId: key,
    triggerPayload,
    triggerSubtype: "schedule_trigger"
});

                await pool.query(
                    `
                        UPDATE scheduled_jobs
                        SET next_run_at = NOW()
                        WHERE workflow_id = $1
                    `,
                    [key]
                );
            } catch (error) {
                console.error(`[Scheduler] Failed workflow ${key}:`, error.message);
            }
        },
        { timezone }
    );

    activeTasks.set(key, task);
}

export async function syncScheduledJob(workflowId) {
    const key = String(workflowId);

    const wfResult = await pool.query(
        `SELECT workflow_id, status FROM workflows WHERE workflow_id = $1`,
        [key]
    );

    const workflow = wfResult.rows[0];
    if (!workflow || workflow.status !== "active") {
        stopInMemoryTask(key);
        await pool.query(`DELETE FROM scheduled_jobs WHERE workflow_id = $1`, [key]);
        return;
    }

    const triggerResult = await pool.query(
        `
            SELECT node_config
            FROM workflow_nodes
            WHERE workflow_id = $1
              AND node_type = 'trigger'
              AND node_config->>'subtype' = 'schedule_trigger'
            LIMIT 1
        `,
        [key]
    );

    const trigger = triggerResult.rows[0];
    const cronExpression = trigger?.node_config?.config?.cron?.trim();
    const timezone = trigger?.node_config?.config?.timezone?.trim() || "UTC";

    await pool.query(`DELETE FROM scheduled_jobs WHERE workflow_id = $1`, [key]);

    if (!cronExpression || !cron.validate(cronExpression)) {
        stopInMemoryTask(key);
        return;
    }

    await pool.query(
        `
            INSERT INTO scheduled_jobs (workflow_id, cron_expression, is_enabled, next_run_at)
            VALUES ($1, $2, TRUE, NOW())
        `,
        [key, cronExpression]
    );

    registerInMemoryTask(key, cronExpression, timezone);
}

export async function initScheduler() {
    try {
        const result = await pool.query(
            `
                SELECT
                    sj.workflow_id,
                    sj.cron_expression,
                    wn.node_config->'config'->>'timezone' AS timezone
                FROM scheduled_jobs sj
                INNER JOIN workflows w
                    ON w.workflow_id = sj.workflow_id
                LEFT JOIN workflow_nodes wn
                    ON wn.workflow_id = sj.workflow_id
                   AND wn.node_config->>'subtype' = 'schedule_trigger'
                WHERE sj.is_enabled = TRUE
                  AND w.status = 'active'
            `
        );

        for (const row of result.rows) {
            registerInMemoryTask(
                row.workflow_id,
                row.cron_expression,
                row.timezone || "UTC"
            );
        }

        console.log(`[Scheduler] Loaded ${result.rows.length} active scheduled job(s).`);
    } catch (error) {
        console.error("[Scheduler] Failed to initialize:", error.message);
    }
}