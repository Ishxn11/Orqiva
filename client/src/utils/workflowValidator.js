const VALID_HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const VALID_OPERATORS = ["equals", "not_equals", "greater_than", "less_than", "contains"];
const VALID_DELAY_UNITS = ["seconds", "minutes", "hours"];
const VALID_AI_PROVIDERS = ["gemini", "openai", "groq", "openrouter", "anthropic"];
const VALID_AI_FORMATS = ["text", "json"];

export function validateSingleNode(nodeData) {
    const errors = [];
    const { node_name, subtype, config = {} } = nodeData || {};

    if (typeof node_name !== "string" || !node_name.trim() || node_name.trim().length > 100) {
        errors.push("Node name is required (max 100 characters).");
    }

    switch (subtype) {
        case "manual_trigger":
            break;

        case "webhook_trigger":
            if (!VALID_HTTP_METHODS.includes(config.method)) {
                errors.push("Select a valid HTTP method.");
            }
            if (typeof config.path !== "string" || !config.path.trim()) {
                errors.push("Webhook path is required (e.g., /hooks/lead).");
            }
            break;

        case "schedule_trigger":
            if (typeof config.cron !== "string" || config.cron.trim().split(/\s+/).length < 5) {
                errors.push("Enter a valid 5-part cron expression (e.g., */5 * * * *).");
            }
            break;

        case "if_else":
        case "comparison":
            if (typeof config.field !== "string" || !config.field.trim()) {
                errors.push("Field name is required.");
            }
            if (!VALID_OPERATORS.includes(config.operator)) {
                errors.push("Select a valid operator.");
            }
            if (config.value === undefined || config.value === null || String(config.value).trim() === "") {
                errors.push("Comparison value is required.");
            }
            break;

        case "send_email":
            if (typeof config.to !== "string" || !config.to.trim()) {
                errors.push("Recipient ('To') email is required.");
            }
            if (typeof config.subject !== "string" || !config.subject.trim()) {
                errors.push("Email subject is required.");
            }
            break;

        case "http_request":
            if (!VALID_HTTP_METHODS.includes(config.method)) {
                errors.push("Select a valid HTTP method.");
            }
            if (
                typeof config.url !== "string" ||
                !(
                    config.url.trim().startsWith("http://") ||
                    config.url.trim().startsWith("https://") ||
                    config.url.trim().startsWith("{{")
                )
            ) {
                errors.push("URL must start with http://, https://, or {{.");
            }
            break;

        case "delay": {
            const duration = Number(config.duration);
            if (!Number.isFinite(duration) || duration <= 0) {
                errors.push("Duration must be a positive number.");
            }
            if (!VALID_DELAY_UNITS.includes(config.unit)) {
                errors.push("Select a valid delay unit.");
            }
            break;
        }

        case "log_message":
            if (typeof config.message !== "string" || !config.message.trim()) {
                errors.push("Log message cannot be empty.");
            }
            break;

        case "send_slack":
        case "send_discord":
            if (typeof config.message !== "string" || !config.message.trim()) {
                errors.push("Message text cannot be empty.");
            }
            break;

        case "ai_prompt": {
            const provider = String(config.provider || "").toLowerCase();
            if (!VALID_AI_PROVIDERS.includes(provider)) {
                errors.push("Select a valid AI provider (Gemini, OpenAI, Groq, OpenRouter, or Anthropic).");
            }
            if (typeof config.prompt !== "string" || !config.prompt.trim()) {
                errors.push("Prompt cannot be empty.");
            }
            if (
                config.responseFormat &&
                !VALID_AI_FORMATS.includes(config.responseFormat)
            ) {
                errors.push("Output format must be Text or Strict JSON.");
            }
            if (config.temperature !== undefined && config.temperature !== "") {
                const temp = Number(config.temperature);
                if (!Number.isFinite(temp) || temp < 0 || temp > 2) {
                    errors.push("Temperature must be between 0 and 2.");
                }
            }
            break;
        }

        default:
            errors.push(`Unsupported node subtype: ${subtype}`);
    }

    return errors;
}

export function hasGraphCycle(nodes, edges) {
    const adjacency = new Map();
    const state = new Map();

    for (const node of nodes) {
        const id = String(node.id);
        adjacency.set(id, []);
        state.set(id, 0);
    }

    for (const edge of edges) {
        const src = String(edge.source);
        const tgt = String(edge.target);
        if (adjacency.has(src)) {
            adjacency.get(src).push(tgt);
        }
    }

    function dfs(current) {
        state.set(current, 1);
        for (const neighbor of adjacency.get(current) || []) {
            const nextState = state.get(neighbor);
            if (nextState === 1) return true;
            if (nextState === 0 && dfs(neighbor)) return true;
        }
        state.set(current, 2);
        return false;
    }

    for (const id of state.keys()) {
        if (state.get(id) === 0 && dfs(id)) {
            return true;
        }
    }

    return false;
}

export function wouldCreateCycle(nodes, edges, candidateEdge) {
    return hasGraphCycle(nodes, [...edges, candidateEdge]);
}

export function validateWorkflowGraph({ name, nodes, edges }) {
    const errors = [];

    if (typeof name !== "string" || !name.trim() || name.trim().length > 150) {
        errors.push("Workflow name cannot be empty (max 150 characters).");
    }

    const triggerCount = nodes.filter((n) => n.data?.node_type === "trigger").length;
    if (triggerCount < 1) {
        errors.push("Workflow must contain at least one Trigger node.");
    }

    const nodeMap = new Map(nodes.map((n) => [String(n.id), n]));

    for (const node of nodes) {
        const nodeErrors = validateSingleNode(node.data);
        for (const err of nodeErrors) {
            errors.push(`[${node.data?.node_name || node.id}] ${err}`);
        }
    }

    const seenEdges = new Set();
    for (const edge of edges) {
        const src = String(edge.source);
        const tgt = String(edge.target);

        if (src === tgt) {
            errors.push("Nodes cannot connect to themselves.");
            continue;
        }

        if (!nodeMap.has(src) || !nodeMap.has(tgt)) {
            errors.push("Connection references a missing node.");
            continue;
        }

        if (nodeMap.get(tgt).data?.node_type === "trigger") {
            errors.push(`Trigger node "${nodeMap.get(tgt).data.node_name}" cannot have incoming connections.`);
        }

        const key = `${src}->${tgt}`;
        if (seenEdges.has(key)) {
            errors.push("Duplicate connections between the same two nodes are not allowed.");
        }
        seenEdges.add(key);
    }

    if (hasGraphCycle(nodes, edges)) {
        errors.push("Cyclic connections detected. Remove loops before saving.");
    }

    return errors;
}