import { Router } from "express";
import pool from "../config/db.js";
import { isValidBigIntId } from "../utils/validators.js";
import { createQueuedRun } from "../engine/workflowEngine.js";
import { enqueueWorkflowRun } from "../queues/workflow.queue.js";
import {
    checkWebhookReplay,
    verifyWebhookSignature
} from "../utils/webhookSecurity.js";

const router = Router();

async function handleWebhook(req, res) {
    try {
        const { workflowId } = req.params;

        if (!isValidBigIntId(workflowId)) {
            return res.status(400).json({ message: "Invalid webhook workflow ID." });
        }

        const wfResult = await pool.query(
            `
                SELECT workflow_id, name, status
                FROM workflows
                WHERE workflow_id = $1
            `,
            [workflowId]
        );

        const workflow = wfResult.rows[0];

        if (!workflow) {
            return res.status(404).json({ message: "Webhook workflow not found." });
        }

        if (workflow.status !== "active") {
            return res.status(400).json({
                message: "Workflow is not active. Activate it before triggering webhooks."
            });
        }

        const triggerResult = await pool.query(
            `
                SELECT node_id, node_config
                FROM workflow_nodes
                WHERE workflow_id = $1
                  AND node_type = 'trigger'
                  AND node_config->>'subtype' = 'webhook_trigger'
                LIMIT 1
            `,
            [workflowId]
        );

        const triggerNode = triggerResult.rows[0];
        if (!triggerNode) {
            return res.status(400).json({
                message: "This workflow does not have a Webhook Trigger node."
            });
        }

        const expectedMethod = (triggerNode.node_config?.config?.method || "POST").toUpperCase();
        if (req.method.toUpperCase() !== expectedMethod) {
            return res.status(405).json({
                message: `Method ${req.method} not allowed. Expected ${expectedMethod}.`
            });
        }

        // Enforce HMAC-SHA256 signature + replay protection when a signing secret is configured
        const signingSecret = (triggerNode.node_config?.config?.secret || "").trim();
        if (signingSecret) {
            const timestamp = req.headers["x-orqiva-timestamp"];
            const signature = req.headers["x-orqiva-signature"];
            const rawBody =
                typeof req.rawBody === "string"
                    ? req.rawBody
                    : JSON.stringify(req.body || {});

            const verification = verifyWebhookSignature({
                secret: signingSecret,
                timestamp,
                signature,
                rawBody
            });

            if (!verification.ok) {
                return res.status(401).json({ message: verification.error });
            }

            const { replayed } = await checkWebhookReplay(workflowId, signature);
            if (replayed) {
                return res.status(409).json({
                    message: "Duplicate webhook delivery rejected (replay protection)."
                });
            }
        }

        const triggerPayload = {
            ...(req.body && typeof req.body === "object" ? req.body : {}),
            _webhook: {
                method: req.method,
                path: req.originalUrl,
                query: req.query,
                verifiedSignature: Boolean(signingSecret)
            }
        };

        const run = await createQueuedRun({
            workflowId,
            triggerPayload
        });

        await enqueueWorkflowRun({
            runId: run.run_id,
            workflowId,
            triggerPayload,
            triggerSubtype: "webhook_trigger"
        });

        return res.status(202).json({
            received: true,
            queued: true,
            run_id: run.run_id,
            status: run.status
        });
    } catch (error) {
        console.error("Error in handleWebhook:", error);
        return res.status(500).json({
            message: "Internal server error while processing webhook."
        });
    }
}

router.all("/:workflowId", handleWebhook);
router.all("/:workflowId/*subpath", handleWebhook);

export default router;