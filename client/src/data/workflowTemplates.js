export const WORKFLOW_TEMPLATES = [
    {
        id: "order-status-router",
        name: "Order Status Router",
        badge: "Ready to run",
        badgeTone: "emerald",
        estimatedNodes: 4,
        summary:
            "Branches incoming orders into fulfillment or pending logs based on payment status—runs immediately with zero API keys.",
        samplePayload: '{"orderId": "ORD-1042", "status": "paid"}',
        steps: ["Manual Trigger", "If / Else", "Log Fulfill", "Log Pending"],
        nodes: [
            {
                id: "tpl_order_trigger",
                node_type: "trigger",
                subtype: "manual_trigger",
                node_name: "Order Received",
                description: "Start manually with a sample order payload.",
                config: {},
                position_x: 80,
                position_y: 190
            },
            {
                id: "tpl_order_condition",
                node_type: "condition",
                subtype: "if_else",
                node_name: "Is Order Paid?",
                description: "Route paid orders to fulfillment and unpaid orders to follow-up.",
                config: {
                    field: "payload.status",
                    operator: "equals",
                    value: "paid"
                },
                position_x: 380,
                position_y: 190
            },
            {
                id: "tpl_order_true",
                node_type: "action",
                subtype: "log_message",
                node_name: "Queue Fulfillment",
                description: "Record paid order ready for dispatch.",
                config: {
                    level: "info",
                    message: "Order {{payload.orderId}} is paid — queuing fulfillment."
                },
                position_x: 720,
                position_y: 80
            },
            {
                id: "tpl_order_false",
                node_type: "action",
                subtype: "log_message",
                node_name: "Log Payment Pending",
                description: "Flag unpaid order for retry or reminder.",
                config: {
                    level: "warn",
                    message: "Order {{payload.orderId}} awaiting payment (status: {{payload.status}})."
                },
                position_x: 720,
                position_y: 300
            }
        ],
        edges: [
            {
                source: "tpl_order_trigger",
                target: "tpl_order_condition",
                source_handle: null
            },
            {
                source: "tpl_order_condition",
                target: "tpl_order_true",
                source_handle: "true"
            },
            {
                source: "tpl_order_condition",
                target: "tpl_order_false",
                source_handle: "false"
            }
        ]
    },
    {
        id: "inbound-lead-qualifier",
        name: "Inbound Lead Qualifier",
        badge: "AI + Routing",
        badgeTone: "violet",
        estimatedNodes: 5,
        summary:
            "Captures webhook leads, summarizes intent with AI, and routes high-budget prospects straight to Slack.",
        samplePayload: '{"company": "Acme Studio", "budget": 12000, "note": "Need workflow automation for 40 reps"}',
        steps: ["Webhook", "AI Prompt", "Compare Budget", "Slack / Log"],
        nodes: [
            {
                id: "tpl_lead_webhook",
                node_type: "trigger",
                subtype: "webhook_trigger",
                node_name: "Inbound Lead Webhook",
                description: "Receive new form submissions over HTTP POST.",
                config: {
                    method: "POST",
                    path: "/hooks/inbound-lead"
                },
                position_x: 60,
                position_y: 190
            },
            {
                id: "tpl_lead_ai",
                node_type: "action",
                subtype: "ai_prompt",
                node_name: "Summarize Lead Intent",
                description: "Generate a concise 2-sentence qualification brief.",
                config: {
                    provider: "gemini",
                    model: "",
                    systemPrompt: "You are a concise B2B sales assistant. Summarize buyer intent in 2 short sentences.",
                    prompt: "Qualify this inbound lead: {{payload}}",
                    temperature: 0.3,
                    responseFormat: "text"
                },
                position_x: 340,
                position_y: 190
            },
            {
                id: "tpl_lead_compare",
                node_type: "condition",
                subtype: "comparison",
                node_name: "Budget > $5,000?",
                description: "Prioritize high-value accounts for instant outreach.",
                config: {
                    field: "payload.budget",
                    operator: "greater_than",
                    value: "5000"
                },
                position_x: 620,
                position_y: 190
            },
            {
                id: "tpl_lead_slack",
                node_type: "action",
                subtype: "send_slack",
                node_name: "Alert Sales Channel",
                description: "Notify sales reps in Slack immediately.",
                config: {
                    message: "Priority lead from {{payload.company}} (budget: {{payload.budget}})."
                },
                position_x: 920,
                position_y: 80
            },
            {
                id: "tpl_lead_log",
                node_type: "action",
                subtype: "log_message",
                node_name: "Log Standard Lead",
                description: "Record standard-tier lead in execution logs.",
                config: {
                    level: "info",
                    message: "Standard lead captured for {{payload.company}}."
                },
                position_x: 920,
                position_y: 300
            }
        ],
        edges: [
            {
                source: "tpl_lead_webhook",
                target: "tpl_lead_ai",
                source_handle: null
            },
            {
                source: "tpl_lead_ai",
                target: "tpl_lead_compare",
                source_handle: null
            },
            {
                source: "tpl_lead_compare",
                target: "tpl_lead_slack",
                source_handle: "true"
            },
            {
                source: "tpl_lead_compare",
                target: "tpl_lead_log",
                source_handle: "false"
            }
        ]
    },
    {
        id: "daily-ops-digest",
        name: "Daily Ops Digest",
        badge: "Scheduled",
        badgeTone: "blue",
        estimatedNodes: 4,
        summary:
            "Runs every weekday at 9:00 AM UTC, pulls status metrics over HTTP, drafts a brief with AI, and emails your team.",
        samplePayload: '{"uptime": "99.98%", "openIncidents": 0, "queuedJobs": 14}',
        steps: ["Schedule (9 AM)", "HTTP Request", "AI Summary", "Send Email"],
        nodes: [
            {
                id: "tpl_ops_schedule",
                node_type: "trigger",
                subtype: "schedule_trigger",
                node_name: "Weekday 9 AM UTC",
                description: "Triggers automatically Monday through Friday.",
                config: {
                    cron: "0 9 * * 1-5",
                    timezone: "UTC"
                },
                position_x: 60,
                position_y: 180
            },
            {
                id: "tpl_ops_http",
                node_type: "action",
                subtype: "http_request",
                node_name: "Fetch Service Metrics",
                description: "Pull latest status JSON from your monitoring endpoint.",
                config: {
                    method: "GET",
                    url: "https://api.example.com/status",
                    headers: "{}",
                    body: "{}"
                },
                position_x: 340,
                position_y: 180
            },
            {
                id: "tpl_ops_ai",
                node_type: "action",
                subtype: "ai_prompt",
                node_name: "Draft Morning Brief",
                description: "Turn raw status JSON into a calm 3-bullet update.",
                config: {
                    provider: "gemini",
                    model: "",
                    systemPrompt: "Write a clear, calm 3-bullet morning operations summary.",
                    prompt: "Summarize these service metrics: {{payload}}",
                    temperature: 0.4,
                    responseFormat: "text"
                },
                position_x: 620,
                position_y: 180
            },
            {
                id: "tpl_ops_email",
                node_type: "action",
                subtype: "send_email",
                node_name: "Email Ops Team",
                description: "Deliver the morning digest via connected SMTP.",
                config: {
                    to: "team@orqiva.dev",
                    subject: "Daily Ops Digest",
                    body: "Here is today's automated status summary from Orqiva."
                },
                position_x: 900,
                position_y: 180
            }
        ],
        edges: [
            {
                source: "tpl_ops_schedule",
                target: "tpl_ops_http",
                source_handle: null
            },
            {
                source: "tpl_ops_http",
                target: "tpl_ops_ai",
                source_handle: null
            },
            {
                source: "tpl_ops_ai",
                target: "tpl_ops_email",
                source_handle: null
            }
        ]
    }
];
