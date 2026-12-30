const VALID_NODE_TYPES = ["trigger", "condition", "action"];

const SUBTYPES_BY_TYPE = {
    trigger: ["manual_trigger", "webhook_trigger", "schedule_trigger"],
    condition: ["if_else", "comparison"],
    action: [
        "send_email",
        "http_request",
        "delay",
        "log_message",
        "send_slack",
        "send_discord",
        "ai_prompt"
    ]
};

const VALID_HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const VALID_OPERATORS = ["equals", "not_equals", "greater_than", "less_than", "contains"];
const VALID_DELAY_UNITS = ["seconds", "minutes", "hours"];
const VALID_AI_PROVIDERS = ["gemini", "openai", "groq", "openrouter", "anthropic"];
const VALID_AI_FORMATS = ["text", "json"];

function validateNodeConfig(subtype, config) {
    const errors = [];
    const cfg = config && typeof config === "object" ? config : {};

    switch (subtype) {
        case "manual_trigger":
            break;

        case "webhook_trigger":
            if (!cfg.method || !VALID_HTTP_METHODS.includes(cfg.method)) {
                errors.push("Webhook Trigger requires a valid HTTP method.");
            }
            if (typeof cfg.path !== "string" || !cfg.path.trim()) {
                errors.push("Webhook Trigger requires a webhook path (e.g., /hooks/lead).");
            }
            break;

        case "schedule_trigger":
            if (typeof cfg.cron !== "string" || cfg.cron.trim().split(/\s+/).length < 5) {
                errors.push("Schedule Trigger requires a valid 5-part cron expression (e.g., */5 * * * *).");
            }
            break;

        case "if_else":
        case "comparison":
            if (typeof cfg.field !== "string" || !cfg.field.trim()) {
                errors.push("Condition node requires a field name.");
            }
            if (!cfg.operator || !VALID_OPERATORS.includes(cfg.operator)) {
                errors.push("Condition node requires a valid comparison operator.");
            }
            if (cfg.value === undefined || cfg.value === null || String(cfg.value).trim() === "") {
                errors.push("Condition node requires a comparison value.");
            }
            break;

        case "send_email":
            if (typeof cfg.to !== "string" || !cfg.to.trim()) {
                errors.push("Send Email action requires a recipient ('to') address.");
            }
            if (typeof cfg.subject !== "string" || !cfg.subject.trim()) {
                errors.push("Send Email action requires a subject.");
            }
            break;

        case "http_request":
            if (!cfg.method || !VALID_HTTP_METHODS.includes(cfg.method)) {
                errors.push("HTTP Request action requires a valid HTTP method.");
            }
            if (
                typeof cfg.url !== "string" ||
                !(
                    cfg.url.trim().startsWith("http://") ||
                    cfg.url.trim().startsWith("https://") ||
                    cfg.url.trim().startsWith("{{")
                )
            ) {
                errors.push("HTTP Request action requires a URL starting with http://, https://, or {{.");
            }
            break;

        case "delay": {
            const duration = Number(cfg.duration);
            if (!Number.isFinite(duration) || duration <= 0) {
                errors.push("Delay action requires a positive numeric duration.");
            }
            if (!cfg.unit || !VALID_DELAY_UNITS.includes(cfg.unit)) {
                errors.push("Delay action requires a valid unit (seconds, minutes, or hours).");
            }
            break;
        }

        case "log_message":
            if (typeof cfg.message !== "string" || !cfg.message.trim()) {
                errors.push("Log Message action requires a non-empty message.");
            }
            break;

        case "send_slack":
        case "send_discord":
            if (typeof cfg.message !== "string" || !cfg.message.trim()) {
                errors.push("Message text cannot be empty.");
            }
            break;

        case "ai_prompt": {
            const provider = String(cfg.provider || "").toLowerCase();
            if (!VALID_AI_PROVIDERS.includes(provider)) {
                errors.push("AI Prompt action requires a valid provider (gemini or openai).");
            }
            if (typeof cfg.prompt !== "string" || !cfg.prompt.trim()) {
                errors.push("AI Prompt action requires a non-empty prompt.");
            }
            if (
                cfg.responseFormat !== undefined &&
                cfg.responseFormat !== "" &&
                !VALID_AI_FORMATS.includes(cfg.responseFormat)
            ) {
                errors.push("AI Prompt responseFormat must be 'text' or 'json'.");
            }
            if (cfg.temperature !== undefined && cfg.temperature !== "") {
                const temp = Number(cfg.temperature);
                if (!Number.isFinite(temp) || temp < 0 || temp > 2) {
                    errors.push("AI Prompt temperature must be a number between 0 and 2.");
                }
            }
            break;
        }

        default:
            errors.push(`Unsupported node subtype: ${subtype}`);
    }

    return errors;
}

function hasCycle(nodeIds, edges) {
    const adjacency = new Map();
    for (const id of nodeIds) {
        adjacency.set(id, []);
    }
    for (const edge of edges) {
        adjacency.get(String(edge.source)).push(String(edge.target));
    }

    // 0 = unvisited, 1 = visiting (in current DFS stack), 2 = visited
    const state = new Map();
    for (const id of nodeIds) {
        state.set(id, 0);
    }

    function dfs(current) {
        state.set(current, 1);
        for (const neighbor of adjacency.get(current) || []) {
            const neighborState = state.get(neighbor);
            if (neighborState === 1) return true;
            if (neighborState === 0 && dfs(neighbor)) return true;
        }
        state.set(current, 2);
        return false;
    }

    for (const id of nodeIds) {
        if (state.get(id) === 0 && dfs(id)) {
            return true;
        }
    }

    return false;
}

export function validateWorkflowPayload(
    { name, nodes = [], edges = [] },
    { requireTrigger = true } = {}
) {
    const errors = [];

    if (typeof name !== "string" || name.trim().length < 1 || name.trim().length > 150) {
        errors.push("Workflow name is required and must be at most 150 characters.");
    }

    if (!Array.isArray(nodes)) {
        errors.push("Nodes must be an array.");
        return errors;
    }

    if (!Array.isArray(edges)) {
        errors.push("Edges must be an array.");
        return errors;
    }

    if (requireTrigger) {
        const triggerCount = nodes.filter((n) => n.node_type === "trigger").length;
        if (triggerCount < 1) {
            errors.push("Every workflow must contain at least one Trigger node.");
        }
    }

    const nodeMap = new Map();

    for (const node of nodes) {
        const nodeId = String(node.id ?? "");
        if (!nodeId) {
            errors.push("Every node must have a valid identifier.");
            continue;
        }

        if (nodeMap.has(nodeId)) {
            errors.push(`Duplicate node identifier detected: ${nodeId}`);
            continue;
        }

        if (!VALID_NODE_TYPES.includes(node.node_type)) {
            errors.push(`Invalid node_type "${node.node_type}" on node "${node.node_name || nodeId}".`);
            continue;
        }

        if (typeof node.node_name !== "string" || !node.node_name.trim() || node.node_name.trim().length > 100) {
            errors.push("Each node must have a name between 1 and 100 characters.");
        }

        const allowedSubtypes = SUBTYPES_BY_TYPE[node.node_type];
        if (!allowedSubtypes.includes(node.subtype)) {
            errors.push(`Invalid subtype "${node.subtype}" for ${node.node_type} node "${node.node_name || nodeId}".`);
        } else {
            const configErrors = validateNodeConfig(node.subtype, node.config);
            for (const cfgErr of configErrors) {
                errors.push(`[${node.node_name || node.subtype}] ${cfgErr}`);
            }
        }

        if (!Number.isFinite(Number(node.position_x)) || !Number.isFinite(Number(node.position_y))) {
            errors.push(`Node "${node.node_name || nodeId}" has invalid canvas coordinates.`);
        }

        nodeMap.set(nodeId, node);
    }

    const edgeSet = new Set();

    for (const edge of edges) {
        const source = String(edge.source ?? "");
        const target = String(edge.target ?? "");

        if (!nodeMap.has(source) || !nodeMap.has(target)) {
            errors.push("Edge references a node that does not exist in this workflow.");
            continue;
        }

        if (source === target) {
            errors.push("Nodes cannot connect to themselves.");
            continue;
        }

        const targetNode = nodeMap.get(target);
        if (targetNode.node_type === "trigger") {
            errors.push(`Trigger node "${targetNode.node_name}" cannot be the target of an incoming connection.`);
        }

        const edgeKey = `${source}->${target}`;
        if (edgeSet.has(edgeKey)) {
            errors.push("Duplicate connections between the same two nodes are not allowed.");
            continue;
        }
        edgeSet.add(edgeKey);
    }

    if (errors.length === 0 && hasCycle(Array.from(nodeMap.keys()), edges)) {
        errors.push("Cyclic connections detected. Workflows must be acyclic (no loops).");
    }

    return errors;
}