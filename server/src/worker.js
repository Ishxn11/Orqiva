import "dotenv/config";
import { Worker } from "bullmq";
import pool from "./config/db.js";
import { createRedisConnection } from "./config/redis.js";
import { WORKFLOW_QUEUE_NAME } from "./queues/workflow.queue.js";
import { executeWorkflow } from "./engine/workflowEngine.js";

const concurrency = Number(process.env.WORKER_CONCURRENCY || 5);

const worker = new Worker(
    WORKFLOW_QUEUE_NAME,
    async (job) => {
        const { runId, workflowId, triggerPayload, triggerSubtype } = job.data;

        console.log(
            `[Worker] Processing job ${job.id} (Run #${runId}, Workflow #${workflowId})`
        );

        const { run, logs } = await executeWorkflow({
            workflowId,
            triggerPayload,
            triggerSubtype,
            existingRunId: runId
        });

        return {
            runId: run.run_id,
            status: run.status,
            steps: logs.length
        };
    },
    {
        connection: createRedisConnection(),
        concurrency
    }
);

worker.on("completed", (job, result) => {
    console.log(
        `[Worker] Completed job ${job.id} → Run #${result.runId} (${result.status}, ${result.steps} steps)`
    );
});

worker.on("failed", (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed:`, err.message);
});

console.log(
    `[Worker] Orqiva BullMQ worker listening on "${WORKFLOW_QUEUE_NAME}" (concurrency: ${concurrency})`
);

async function shutdown(signal) {
    console.log(`[Worker] Received ${signal}. Shutting down gracefully...`);
    await worker.close();
    await pool.end();
    process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));