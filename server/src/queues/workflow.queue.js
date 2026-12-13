import { Queue } from "bullmq";
import { createRedisConnection } from "../config/redis.js";

export const WORKFLOW_QUEUE_NAME = "orqiva-workflow-runs";

let queueInstance = null;

export function getWorkflowQueue() {
    if (!queueInstance) {
        queueInstance = new Queue(WORKFLOW_QUEUE_NAME, {
            connection: createRedisConnection(),
            defaultJobOptions: {
                attempts: 3,
                backoff: {
                    type: "exponential",
                    delay: 2000
                },
                removeOnComplete: 500,
                removeOnFail: 1000
            }
        });
    }
    return queueInstance;
}

export async function enqueueWorkflowRun({
    runId,
    workflowId,
    triggerPayload = {},
    triggerSubtype = null
}) {
    const queue = getWorkflowQueue();

    const job = await queue.add(
        "execute-workflow",
        {
            runId: String(runId),
            workflowId: String(workflowId),
            triggerPayload,
            triggerSubtype
        },
        {
            jobId: `run_${runId}`
        }
    );

    return job;
}