import pool from "../config/db.js";
import { decryptCredentials } from "../utils/crypto.js";
import nodemailer from "nodemailer";
import { getValueByPath, resolveConfigTemplates } from "./templateResolver.js";
import { runAiPrompt } from "./aiClient.js";

const MAX_SYNC_DELAY_MS = 15000;
const HTTP_TIMEOUT_MS = 10000;

function isBlockedHost(urlString) {
    try {
        const parsed = new URL(urlString);
        const host = parsed.hostname.toLowerCase();
        return (
            host === "localhost" ||
            host === "127.0.0.1" ||
            host === "::1" ||
            host === "0.0.0.0" ||
            host.startsWith("169.254.")
        );
    } catch {
        return true;
    }
}

function evaluateCondition(field, operator, expectedRaw, context) {
    let actual = getValueByPath(context, field);
    if (actual === undefined && !field.startsWith("payload.")) {
        actual = getValueByPath(context.payload, field);
    }

    const actualStr = actual === undefined || actual === null ? "" : String(actual);
    const expectedStr = expectedRaw === undefined || expectedRaw === null ? "" : String(expectedRaw);

    let matched = false;

    switch (operator) {
        case "equals":
            matched = actualStr === expectedStr;
            break;
        case "not_equals":
            matched = actualStr !== expectedStr;
            break;
        case "greater_than":
            matched = Number(actual) > Number(expectedRaw);
            break;
        case "less_than":
            matched = Number(actual) < Number(expectedRaw);
            break;
        case "contains":
            matched = actualStr.toLowerCase().includes(expectedStr.toLowerCase());
            break;
        default:
            throw new Error(`Unsupported condition operator: ${operator}`);
    }

    return {
        matched,
        field,
        operator,
        actualValue: actual ?? null,
        expectedValue: expectedRaw
    };
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendEmailAction(config, context) {
    const to = (config.to || "").trim();
    const subject = (config.subject || "").trim();
    const body = config.body || "";

    if (!to || !subject) {
        throw new Error("Send Email requires both 'to' and 'subject'.");
    }

    let smtpHost = process.env.SMTP_HOST;
    let smtpPort = process.env.SMTP_PORT || 587;
    let smtpUser = process.env.SMTP_USER;
    let smtpPass = process.env.SMTP_PASS;
    let smtpFrom = process.env.SMTP_FROM || smtpUser;
    let source = "env";

    if (context?.workspaceId) {
        const intResult = await pool.query(
            `
                SELECT credentials
                FROM integrations
                WHERE workspace_id = $1
                  AND provider = 'smtp'
                  AND connection_status = 'connected'
                ORDER BY created_at DESC
                LIMIT 1
            `,
            [context.workspaceId]
        );

        if (intResult.rows[0]?.credentials) {
            const decrypted = decryptCredentials(intResult.rows[0].credentials);
            if (decrypted.host && decrypted.user && decrypted.pass) {
                smtpHost = decrypted.host;
                smtpPort = decrypted.port || 587;
                smtpUser = decrypted.user;
                smtpPass = decrypted.pass;
                smtpFrom = decrypted.from || decrypted.user;
                source = "workspace_integration";
            }
        }
    }

    if (!smtpHost || !smtpUser || !smtpPass) {
        return {
            mode: "preview",
            to,
            subject,
            body,
            note: "No connected SMTP integration or .env SMTP found; logged preview."
        };
    }

    const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(smtpPort),
        secure: Number(smtpPort) === 465,
        auth: { user: smtpUser, pass: smtpPass }
    });

    const info = await transporter.sendMail({
        from: smtpFrom,
        to,
        subject,
        text: body
    });

    return {
        mode: "smtp",
        source,
        messageId: info.messageId,
        to,
        subject
    };
}

async function sendIntegrationWebhook(provider, payload, context) {
    if (!context?.workspaceId) {
        throw new Error(`Missing workspace context for ${provider} action.`);
    }

    const intResult = await pool.query(
        `
            SELECT credentials
            FROM integrations
            WHERE workspace_id = $1
              AND provider = $2
              AND connection_status = 'connected'
            ORDER BY created_at DESC
            LIMIT 1
        `,
        [context.workspaceId, provider]
    );

    const storedCreds = intResult.rows[0]?.credentials;
    if (!storedCreds) {
        throw new Error(
            `No connected ${provider} integration found. Connect one under Integrations first.`
        );
    }

    const creds = decryptCredentials(storedCreds);
    const webhookUrl = (creds.webhook_url || "").trim();

    if (!webhookUrl || isBlockedHost(webhookUrl)) {
        throw new Error(`Invalid ${provider} webhook URL in workspace integration.`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);

    try {
        const response = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error(`${provider} webhook returned HTTP ${response.status}.`);
        }

        return {
            provider,
            sent: true,
            status: response.status,
            payload
        };
    } finally {
        clearTimeout(timer);
    }
}

async function aiPromptAction(config, context) {
    const provider = String(config.provider || "gemini").toLowerCase();
    if (!["gemini", "openai"].includes(provider)) {
        throw new Error(`Unsupported AI provider "${provider}". Use "gemini" or "openai".`);
    }

    let apiKey =
        provider === "gemini"
            ? process.env.GEMINI_API_KEY
            : process.env.OPENAI_API_KEY;
    let defaultModel = "";
    let source = "env";

    if (context?.workspaceId) {
        const intResult = await pool.query(
            `
                SELECT credentials
                FROM integrations
                WHERE workspace_id = $1
                  AND provider = $2
                  AND connection_status = 'connected'
                ORDER BY created_at DESC
                LIMIT 1
            `,
            [context.workspaceId, provider]
        );

        if (intResult.rows[0]?.credentials) {
            const decrypted = decryptCredentials(intResult.rows[0].credentials);
            if (decrypted.api_key) {
                apiKey = decrypted.api_key;
                defaultModel = decrypted.default_model || "";
                source = "workspace_integration";
            }
        }
    }

    if (!apiKey) {
        throw new Error(
            `No connected ${provider} integration found. Connect one under Integrations first.`
        );
    }

    const result = await runAiPrompt({
        provider,
        apiKey,
        model: (config.model || defaultModel || "").trim(),
        systemPrompt: config.systemPrompt || "",
        prompt: config.prompt || "",
        temperature: config.temperature ?? 0.7,
        responseFormat: config.responseFormat || "text"
    });

    return {
        ...result,
        source
    };
}

export async function executeNode(node, context) {
    const subtype = node.node_config?.subtype;
    const rawConfig = node.node_config?.config || {};
    const config = resolveConfigTemplates(rawConfig, context);

    switch (subtype) {
        case "manual_trigger":
        case "webhook_trigger":
        case "schedule_trigger":
            return {
                triggered: true,
                triggerType: subtype,
                payload: context.payload
            };

        case "if_else":
        case "comparison":
            return evaluateCondition(
                config.field || "",
                config.operator || "equals",
                config.value,
                context
            );

        case "log_message":
            return {
                level: config.level || "info",
                message: config.message || "",
                loggedAt: new Date().toISOString()
            };

        case "delay": {
            const duration = Number(config.duration) || 1;
            const unit = config.unit || "seconds";
            const multiplier =
                unit === "hours" ? 3600000 : unit === "minutes" ? 60000 : 1000;
            const requestedMs = duration * multiplier;
            const actualWaitMs = Math.min(requestedMs, MAX_SYNC_DELAY_MS);

            await sleep(actualWaitMs);

            return {
                requestedDuration: `${duration} ${unit}`,
                actualWaitMs,
                capped: requestedMs > MAX_SYNC_DELAY_MS
            };
        }

        case "http_request": {
            const method = (config.method || "GET").toUpperCase();
            const url = (config.url || "").trim();

            if (!url || isBlockedHost(url)) {
                throw new Error("HTTP Request URL is invalid or targets a blocked local host.");
            }

            let parsedHeaders = {};
            if (typeof config.headers === "string" && config.headers.trim()) {
                try {
                    parsedHeaders = JSON.parse(config.headers);
                } catch {
                    throw new Error("HTTP Request headers must be valid JSON.");
                }
            }

            const fetchOptions = {
                method,
                headers: parsedHeaders
            };

            if (!["GET", "HEAD"].includes(method) && config.body) {
                fetchOptions.body =
                    typeof config.body === "string"
                        ? config.body
                        : JSON.stringify(config.body);
                if (!parsedHeaders["Content-Type"] && !parsedHeaders["content-type"]) {
                    fetchOptions.headers["Content-Type"] = "application/json";
                }
            }

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);

            try {
                const response = await fetch(url, {
                    ...fetchOptions,
                    signal: controller.signal
                });

                const text = await response.text();
                let parsedBody = text;
                try {
                    parsedBody = JSON.parse(text);
                } catch {
                    // Keep plain text when response is not JSON
                }

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status} from ${url}`);
                }

                return {
                    status: response.status,
                    ok: response.ok,
                    body: parsedBody
                };
            } finally {
                clearTimeout(timer);
            }
        }

        case "send_email":
            return sendEmailAction(config, context);

        case "send_slack":
            if (!config.message || !config.message.trim()) {
                throw new Error("Send Slack Message requires non-empty message text.");
            }
            return sendIntegrationWebhook(
                "slack",
                { text: config.message.trim() },
                context
            );

        case "send_discord":
            if (!config.message || !config.message.trim()) {
                throw new Error("Send Discord Message requires non-empty message text.");
            }
            return sendIntegrationWebhook(
                "discord",
                {
                    username: (config.username || "Orqiva").trim(),
                    content: config.message.trim()
                },
                context
            );

        case "ai_prompt":
            return aiPromptAction(config, context);

        default:
            throw new Error(`Unsupported node subtype: ${subtype}`);
    }
}