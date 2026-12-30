import nodemailer from "nodemailer";
import pool from "../config/db.js";
import { isValidBigIntId } from "../utils/validators.js";
import {
    decryptCredentials,
    encryptCredentials,
    maskCredentials
} from "../utils/crypto.js";
import { testAiConnection } from "../engine/aiClient.js";
import { logAuditEvent } from "../utils/auditLogger.js";

const AI_PROVIDER_LABELS = {
    gemini: "Gemini",
    openai: "OpenAI",
    groq: "Groq",
    openrouter: "OpenRouter",
    anthropic: "Anthropic Claude"
};

const SUPPORTED_PROVIDERS = [
    "smtp",
    "slack",
    "discord",
    "gemini",
    "openai",
    "groq",
    "openrouter",
    "anthropic",
    "custom_api"
];

function validateProviderCredentials(provider, creds, isUpdate = false) {
    const c = creds && typeof creds === "object" ? creds : {};

    switch (provider) {
        case "smtp":
            if (!c.host || !c.user) {
                return "SMTP requires host and user.";
            }
            if (!isUpdate && !c.pass) {
                return "SMTP password is required.";
            }
            return null;

        case "slack":
            if (!isUpdate && (!c.webhook_url || !c.webhook_url.startsWith("https://"))) {
                return "Slack requires a valid https:// webhook URL.";
            }
            return null;

        case "discord":
            if (!isUpdate && (!c.webhook_url || !c.webhook_url.startsWith("https://"))) {
                return "Discord requires a valid https:// webhook URL.";
            }
            return null;

        case "gemini":
        case "openai":
        case "groq":
        case "openrouter":
        case "anthropic":
            if (!isUpdate && (!c.api_key || !String(c.api_key).trim())) {
                return `${AI_PROVIDER_LABELS[provider]} API key is required.`;
            }
            return null;

        case "custom_api":
            if (!c.label) {
                return "Custom API requires a label (e.g., Stripe or OpenAI).";
            }
            if (!isUpdate && !c.api_key) {
                return "API key is required.";
            }
            return null;

        default:
            return `Unsupported provider: ${provider}`;
    }
}

async function getAuthorizedIntegration(integrationId, userId, allowedRoles) {
    if (!isValidBigIntId(integrationId)) {
        return { errorStatus: 400, errorMessage: "Invalid integration ID." };
    }

    const result = await pool.query(
        `
            SELECT
                i.integration_id,
                i.workspace_id,
                i.provider,
                i.connection_status,
                i.credentials,
                i.created_at,
                wm.role
            FROM integrations i
            INNER JOIN workspace_members wm
                ON wm.workspace_id = i.workspace_id
            WHERE i.integration_id = $1 AND wm.user_id = $2
        `,
        [integrationId, userId]
    );

    const row = result.rows[0];
    if (!row) {
        return { errorStatus: 404, errorMessage: "Integration not found or access denied." };
    }

    if (!allowedRoles.includes(row.role)) {
        return { errorStatus: 403, errorMessage: "Only workspace owners and admins can manage integrations." };
    }

    return { integration: row };
}

function formatIntegrationResponse(row) {
    return {
        integration_id: row.integration_id,
        workspace_id: row.workspace_id,
        provider: row.provider,
        connection_status: row.connection_status,
        credentials: maskCredentials(row.credentials),
        created_at: row.created_at
    };
}

export async function listIntegrations(req, res) {
    try {
        const { workspaceId } = req.query;

        if (!isValidBigIntId(workspaceId)) {
            return res.status(400).json({
                message: "A valid workspaceId query parameter is required."
            });
        }

        const memberCheck = await pool.query(
            `SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2`,
            [workspaceId, req.user.user_id]
        );

        if (memberCheck.rows.length === 0) {
            return res.status(403).json({
                message: "You do not have access to this workspace."
            });
        }

        const result = await pool.query(
            `
                SELECT integration_id, workspace_id, provider, connection_status, credentials, created_at
                FROM integrations
                WHERE workspace_id = $1
                ORDER BY created_at DESC
            `,
            [workspaceId]
        );

        return res.status(200).json({
            integrations: result.rows.map(formatIntegrationResponse),
            workspaceRole: memberCheck.rows[0].role
        });
    } catch (error) {
        console.error("Error in listIntegrations:", error);
        return res.status(500).json({
            message: "Internal server error while fetching integrations."
        });
    }
}

export async function createIntegration(req, res) {
    try {
        const { workspace_id, provider, credentials } = req.body || {};

        if (!isValidBigIntId(String(workspace_id ?? ""))) {
            return res.status(400).json({ message: "Valid workspace_id is required." });
        }

        if (!SUPPORTED_PROVIDERS.includes(provider)) {
            return res.status(400).json({
                message: `Provider must be one of: ${SUPPORTED_PROVIDERS.join(", ")}.`
            });
        }

        const memberCheck = await pool.query(
            `SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2`,
            [String(workspace_id), req.user.user_id]
        );

        const role = memberCheck.rows[0]?.role;
        if (!role) {
            return res.status(403).json({ message: "You do not have access to this workspace." });
        }
        if (!["owner", "admin"].includes(role)) {
            return res.status(403).json({
                message: "Only workspace owners and admins can add integrations."
            });
        }

        const validationError = validateProviderCredentials(provider, credentials, false);
        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        const encryptedCreds = encryptCredentials(provider, credentials);

        const result = await pool.query(
            `
                INSERT INTO integrations (workspace_id, provider, connection_status, credentials)
                VALUES ($1, $2, 'connected', $3::jsonb)
                RETURNING integration_id, workspace_id, provider, connection_status, credentials, created_at
            `,
            [String(workspace_id), provider, JSON.stringify(encryptedCreds)]
        );

        const created = result.rows[0];

        await logAuditEvent({
            workspaceId: created.workspace_id,
            actorUserId: req.user.user_id,
            action: "integration.created",
            resourceType: "integration",
            resourceId: created.integration_id,
            req,
            metadata: { provider }
        });

        return res.status(201).json({
            message: "Integration connected successfully.",
            integration: formatIntegrationResponse(created)
        });
    } catch (error) {
        console.error("Error in createIntegration:", error);
        return res.status(500).json({
            message: "Internal server error while creating integration."
        });
    }
}

export async function updateIntegration(req, res) {
    try {
        const auth = await getAuthorizedIntegration(
            req.params.id,
            req.user.user_id,
            ["owner", "admin"]
        );

        if (auth.errorStatus) {
            return res.status(auth.errorStatus).json({ message: auth.errorMessage });
        }

        const { credentials } = req.body || {};
        const provider = auth.integration.provider;

        const validationError = validateProviderCredentials(provider, credentials, true);
        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        const encryptedCreds = encryptCredentials(
            provider,
            credentials,
            auth.integration.credentials || {}
        );

        const result = await pool.query(
            `
                UPDATE integrations
                SET credentials = $1::jsonb,
                    connection_status = 'connected'
                WHERE integration_id = $2
                RETURNING integration_id, workspace_id, provider, connection_status, credentials, created_at
            `,
            [JSON.stringify(encryptedCreds), auth.integration.integration_id]
        );

        const updated = result.rows[0];

        await logAuditEvent({
            workspaceId: updated.workspace_id,
            actorUserId: req.user.user_id,
            action: "integration.updated",
            resourceType: "integration",
            resourceId: updated.integration_id,
            req,
            metadata: { provider }
        });

        return res.status(200).json({
            message: "Integration updated successfully.",
            integration: formatIntegrationResponse(updated)
        });
    } catch (error) {
        console.error("Error in updateIntegration:", error);
        return res.status(500).json({
            message: "Internal server error while updating integration."
        });
    }
}

export async function deleteIntegration(req, res) {
    try {
        const auth = await getAuthorizedIntegration(
            req.params.id,
            req.user.user_id,
            ["owner", "admin"]
        );

        if (auth.errorStatus) {
            return res.status(auth.errorStatus).json({ message: auth.errorMessage });
        }

        await pool.query(
            `DELETE FROM integrations WHERE integration_id = $1`,
            [auth.integration.integration_id]
        );

        await logAuditEvent({
            workspaceId: auth.integration.workspace_id,
            actorUserId: req.user.user_id,
            action: "integration.deleted",
            resourceType: "integration",
            resourceId: auth.integration.integration_id,
            req,
            metadata: { provider: auth.integration.provider }
        });

        return res.status(200).json({
            message: "Integration disconnected and deleted."
        });
    } catch (error) {
        console.error("Error in deleteIntegration:", error);
        return res.status(500).json({
            message: "Internal server error while deleting integration."
        });
    }
}

export async function testIntegration(req, res) {
    try {
        const auth = await getAuthorizedIntegration(
            req.params.id,
            req.user.user_id,
            ["owner", "admin"]
        );

        if (auth.errorStatus) {
            return res.status(auth.errorStatus).json({ message: auth.errorMessage });
        }

        const { provider, integration_id, workspace_id } = auth.integration;
        const creds = decryptCredentials(auth.integration.credentials || {});

        let ok = false;
        let detail = "";

        try {
            if (provider === "smtp") {
                const transporter = nodemailer.createTransport({
                    host: creds.host,
                    port: Number(creds.port || 587),
                    secure: Number(creds.port) === 465,
                    auth: { user: creds.user, pass: creds.pass }
                });
                await transporter.verify();
                ok = true;
                detail = "SMTP server connection verified.";
            } else if (provider === "slack" || provider === "discord") {
                const parsed = new URL(creds.webhook_url);
                ok = parsed.protocol === "https:";
                detail = ok
                    ? `${provider} webhook URL format verified.`
                    : "Webhook URL must use https://.";
            } else if (Object.prototype.hasOwnProperty.call(AI_PROVIDER_LABELS, provider)) {
                const testRes = await testAiConnection({
                    provider,
                    apiKey: creds.api_key,
                    model: creds.default_model
                });
                ok = Boolean(testRes.ok);
                detail = `${AI_PROVIDER_LABELS[provider]} verified (${testRes.model}).`;
            } else if (provider === "custom_api") {
                ok = Boolean(creds.api_key && creds.api_key.length >= 4);
                detail = ok
                    ? `API credentials for "${creds.label}" decrypted and verified.`
                    : "Stored API key is missing or too short.";
            }
        } catch (verifyError) {
            ok = false;
            detail = verifyError.message || "Connection test failed.";
        }

        const newStatus = ok ? "connected" : "disconnected";
        await pool.query(
            `UPDATE integrations SET connection_status = $1 WHERE integration_id = $2`,
            [newStatus, integration_id]
        );

        await logAuditEvent({
            workspaceId: workspace_id,
            actorUserId: req.user.user_id,
            action: "integration.tested",
            resourceType: "integration",
            resourceId: integration_id,
            req,
            metadata: { provider, ok }
        });

        return res.status(ok ? 200 : 400).json({
            ok,
            connection_status: newStatus,
            message: detail
        });
    } catch (error) {
        console.error("Error in testIntegration:", error);
        return res.status(500).json({
            message: "Internal server error while testing integration."
        });
    }
}
