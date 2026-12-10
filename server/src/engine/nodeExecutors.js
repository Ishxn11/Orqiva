import nodemailer from "nodemailer";
import { getValueByPath, resolveConfigTemplates } from "./templateResolver.js";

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

async function sendEmailAction(config) {
    const to = (config.to || "").trim();
    const subject = (config.subject || "").trim();
    const body = config.body || "";

    if (!to || !subject) {
        throw new Error("Send Email requires both 'to' and 'subject'.");
    }

    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
        return {
            mode: "preview",
            to,
            subject,
            body,
            note: "SMTP credentials not configured in server/.env; email logged in preview mode."
        };
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT || 587),
        secure: Number(SMTP_PORT) === 465,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        }
    });

    const info = await transporter.sendMail({
        from: SMTP_FROM || SMTP_USER,
        to,
        subject,
        text: body
    });

    return {
        mode: "smtp",
        messageId: info.messageId,
        to,
        subject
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
            return sendEmailAction(config);

        default:
            throw new Error(`Unsupported node subtype: ${subtype}`);
    }
}