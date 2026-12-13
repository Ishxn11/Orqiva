export const NODE_CATEGORIES = [
    { id: "trigger", label: "Triggers", accent: "emerald" },
    { id: "condition", label: "Conditions", accent: "amber" },
    { id: "action", label: "Actions", accent: "blue" }
];

export const NODE_CATALOG = [
    // --- TRIGGERS ---
    {
        node_type: "trigger",
        subtype: "manual_trigger",
        label: "Manual Trigger",
        shortLabel: "Manual",
        defaultDescription: "Start this workflow manually on demand.",
        defaultConfig: {}
    },
    {
        node_type: "trigger",
        subtype: "webhook_trigger",
        label: "Webhook Trigger",
        shortLabel: "Webhook",
        defaultDescription: "Trigger workflow via an incoming HTTP request.",
        defaultConfig: {
            method: "POST",
            path: "/hooks/new-event"
        }
    },
    {
        node_type: "trigger",
        subtype: "schedule_trigger",
        label: "Schedule Trigger",
        shortLabel: "Schedule",
        defaultDescription: "Run workflow automatically on a cron schedule.",
        defaultConfig: {
            cron: "0 9 * * *",
            timezone: "UTC"
        }
    },

    // --- CONDITIONS ---
    {
        node_type: "condition",
        subtype: "if_else",
        label: "If / Else Condition",
        shortLabel: "If / Else",
        defaultDescription: "Branch workflow into True or False paths.",
        defaultConfig: {
            field: "payload.status",
            operator: "equals",
            value: "active"
        }
    },
    {
        node_type: "condition",
        subtype: "comparison",
        label: "Comparison Condition",
        shortLabel: "Compare",
        defaultDescription: "Continue only when a comparison rule matches.",
        defaultConfig: {
            field: "payload.amount",
            operator: "greater_than",
            value: "100"
        }
    },

    // --- ACTIONS ---
    {
        node_type: "action",
        subtype: "ai_prompt",
        label: "AI Prompt",
        shortLabel: "AI",
        defaultDescription: "Generate text or structured JSON with Gemini or OpenAI.",
        defaultConfig: {
            provider: "gemini",
            model: "",
            systemPrompt: "You are a concise workflow automation assistant.",
            prompt: "Summarize this payload: {{payload}}",
            temperature: 0.7,
            responseFormat: "text"
        }
    },
    {
        node_type: "action",
        subtype: "send_slack",
        label: "Send Slack Message",
        shortLabel: "Slack",
        defaultDescription: "Post a message using your connected Slack integration.",
        defaultConfig: {
            message: "Orqiva alert: {{payload.status}}"
        }
    },
    {
        node_type: "action",
        subtype: "send_discord",
        label: "Send Discord Message",
        shortLabel: "Discord",
        defaultDescription: "Post a message using your connected Discord integration.",
        defaultConfig: {
            username: "Orqiva",
            message: "Orqiva alert: {{payload.status}}"
        }
    },
    {
        node_type: "action",
        subtype: "send_email",
        label: "Send Email",
        shortLabel: "Email",
        defaultDescription: "Send an email notification.",
        defaultConfig: {
            to: "team@orqiva.dev",
            subject: "Workflow Notification",
            body: "Hello from Orqiva."
        }
    },
    {
        node_type: "action",
        subtype: "http_request",
        label: "HTTP Request",
        shortLabel: "HTTP",
        defaultDescription: "Call an external REST API endpoint.",
        defaultConfig: {
            method: "POST",
            url: "https://api.example.com/webhook",
            headers: "{}",
            body: "{}"
        }
    },
    {
        node_type: "action",
        subtype: "delay",
        label: "Delay",
        shortLabel: "Delay",
        defaultDescription: "Pause workflow execution for a set duration.",
        defaultConfig: {
            duration: 5,
            unit: "minutes"
        }
    },
    {
        node_type: "action",
        subtype: "log_message",
        label: "Log Message",
        shortLabel: "Log",
        defaultDescription: "Write a message to execution logs.",
        defaultConfig: {
            level: "info",
            message: "Step completed successfully."
        }
    }
];

export function getNodeTemplate(subtype) {
    return NODE_CATALOG.find((item) => item.subtype === subtype) || null;
}

export function createFlowNodeFromTemplate(template, position) {
    const uniqueId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    return {
        id: uniqueId,
        type: "orqivaNode",
        position: {
            x: Math.round(position.x),
            y: Math.round(position.y)
        },
        data: {
            node_type: template.node_type,
            subtype: template.subtype,
            node_name: template.label,
            description: template.defaultDescription,
            config: { ...template.defaultConfig }
        }
    };
}