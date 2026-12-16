import { useEffect, useState } from "react";
import { Check, Copy, Trash2 } from "lucide-react";
import { validateSingleNode } from "../../utils/workflowValidator";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const CONDITION_OPERATORS = [
    { value: "equals", label: "Equals" },
    { value: "not_equals", label: "Not Equals" },
    { value: "greater_than", label: "Greater Than" },
    { value: "less_than", label: "Less Than" },
    { value: "contains", label: "Contains" }
];

const INPUT_CLASS =
    "mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:5000").replace(/\/+$/, "");

function NodeConfigPanel({ workflowId, selectedNode, onSaveConfig, onDeleteNode }) {
    const [nodeName, setNodeName] = useState("");
    const [description, setDescription] = useState("");
    const [config, setConfig] = useState({});
    const [errors, setErrors] = useState([]);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [copiedWebhook, setCopiedWebhook] = useState(false);

    useEffect(() => {
        if (!selectedNode) return;
        setNodeName(selectedNode.data.node_name || "");
        setDescription(selectedNode.data.description || "");
        setConfig({ ...(selectedNode.data.config || {}) });
        setErrors([]);
        setSavedFeedback(false);
    }, [selectedNode]);

    if (!selectedNode) {
        return (
            <aside className="flex h-full w-80 shrink-0 flex-col border-l border-zinc-800 bg-zinc-900">
                <div className="border-b border-zinc-800 px-4 py-3">
                    <h2 className="text-sm font-semibold text-white">
                        Node Configuration
                    </h2>
                </div>
                <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-zinc-500">
                    Select any node on the canvas to configure its properties.
                </div>
            </aside>
        );
    }

    const { node_type, subtype } = selectedNode.data;

    function updateField(key, value) {
        setConfig((prev) => ({ ...prev, [key]: value }));
        setSavedFeedback(false);
    }

    function handleSubmit(e) {
        e.preventDefault();
        const updatedData = {
            ...selectedNode.data,
            node_name: nodeName.trim(),
            description: description.trim(),
            config
        };

        const validationErrors = validateSingleNode(updatedData);
        if (validationErrors.length > 0) {
            setErrors(validationErrors);
            setSavedFeedback(false);
            return;
        }

        setErrors([]);
        onSaveConfig(selectedNode.id, updatedData);
        setSavedFeedback(true);
    }

    return (
        <aside className="flex h-full w-80 shrink-0 flex-col border-l border-zinc-800 bg-zinc-900">
            <div className="border-b border-zinc-800 px-4 py-3">
                <h2 className="text-sm font-semibold text-white">
                    Node Configuration
                </h2>
                <p className="mt-0.5 text-xs capitalize text-zinc-500">
                    {node_type} · {subtype.replace(/_/g, " ")}
                </p>
            </div>

            <form
                onSubmit={handleSubmit}
                className="flex flex-1 flex-col justify-between overflow-y-auto p-4"
            >
                <div className="space-y-4">
                    {errors.length > 0 && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                            <ul className="list-disc space-y-1 pl-4">
                                {errors.map((err) => (
                                    <li key={err}>{err}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {savedFeedback && (
                        <div className="flex items-center gap-2 rounded-xl border border-green-500/30 bg-green-500/10 p-2.5 text-xs text-green-400">
                            <Check className="h-3.5 w-3.5" />
                            Node configuration applied.
                        </div>
                    )}

                    {/* Common Fields */}
                    <div>
                        <label className="block text-xs font-medium text-zinc-300">
                            Node Name
                        </label>
                        <input
                            type="text"
                            required
                            maxLength={100}
                            value={nodeName}
                            onChange={(e) => {
                                setNodeName(e.target.value);
                                setSavedFeedback(false);
                            }}
                            className={INPUT_CLASS}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-zinc-300">
                            Description
                        </label>
                        <textarea
                            rows={2}
                            value={description}
                            onChange={(e) => {
                                setDescription(e.target.value);
                                setSavedFeedback(false);
                            }}
                            placeholder="Optional notes for this step..."
                            className={INPUT_CLASS}
                        />
                    </div>

                    {/* Subtype-Specific Configuration */}
                    <div className="space-y-3 border-t border-zinc-800 pt-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                            Parameters
                        </p>

                        {subtype === "manual_trigger" && (
                            <p className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-400">
                                Manual Trigger starts this workflow on demand. No extra parameters required.
                            </p>
                        )}

                        {subtype === "webhook_trigger" && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        HTTP Method
                                    </label>
                                    <select
                                        value={config.method || "POST"}
                                        onChange={(e) => updateField("method", e.target.value)}
                                        className={INPUT_CLASS}
                                    >
                                        {HTTP_METHODS.map((m) => (
                                            <option key={m} value={m}>
                                                {m}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Webhook Path
                                    </label>
                                    <div className="mt-1.5 rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-medium text-zinc-400">
                                                Webhook URL
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const cleanPath = (config.path || "").startsWith("/")
                                                        ? config.path
                                                        : `/${config.path || ""}`;
                                                    const fullUrl = `${API_URL}/api/webhooks/${workflowId}${cleanPath === "/" ? "" : cleanPath}`;
                                                    navigator.clipboard.writeText(fullUrl);
                                                    setCopiedWebhook(true);
                                                    setTimeout(() => setCopiedWebhook(false), 1800);
                                                }}
                                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-blue-400 hover:underline"
                                            >
                                                <Copy className="h-3 w-3" />
                                                {copiedWebhook ? "Copied!" : "Copy"}
                                            </button>
                                        </div>
                                        <p className="mt-1 break-all font-mono text-[11px] text-zinc-300">
                                            {`${API_URL}/api/webhooks/${workflowId}${(config.path || "").startsWith("/") ? config.path : `/${config.path || ""}`}`}
                                        </p>
                                    </div>
                                    <input
                                        type="text"
                                        value={config.path || ""}
                                        onChange={(e) => updateField("path", e.target.value)}
                                        placeholder="/hooks/lead-created"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "schedule_trigger" && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Cron Expression
                                    </label>
                                    <input
                                        type="text"
                                        value={config.cron || ""}
                                        onChange={(e) => updateField("cron", e.target.value)}
                                        placeholder="0 9 * * *"
                                        className={INPUT_CLASS}
                                    />
                                    <p className="mt-1 text-[11px] text-zinc-500">
                                        5-part cron (e.g., */15 * * * * = every 15 min)
                                    </p>
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Timezone
                                    </label>
                                    <input
                                        type="text"
                                        value={config.timezone || "UTC"}
                                        onChange={(e) => updateField("timezone", e.target.value)}
                                        placeholder="UTC or Asia/Kolkata"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </>
                        )}

                        {(subtype === "if_else" || subtype === "comparison") && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Field
                                    </label>
                                    <input
                                        type="text"
                                        value={config.field || ""}
                                        onChange={(e) => updateField("field", e.target.value)}
                                        placeholder="payload.status"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Operator
                                    </label>
                                    <select
                                        value={config.operator || "equals"}
                                        onChange={(e) => updateField("operator", e.target.value)}
                                        className={INPUT_CLASS}
                                    >
                                        {CONDITION_OPERATORS.map((op) => (
                                            <option key={op.value} value={op.value}>
                                                {op.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Comparison Value
                                    </label>
                                    <input
                                        type="text"
                                        value={config.value ?? ""}
                                        onChange={(e) => updateField("value", e.target.value)}
                                        placeholder="active"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "send_email" && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        To (Recipient)
                                    </label>
                                    <input
                                        type="text"
                                        value={config.to || ""}
                                        onChange={(e) => updateField("to", e.target.value)}
                                        placeholder="user@example.com"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Subject
                                    </label>
                                    <input
                                        type="text"
                                        value={config.subject || ""}
                                        onChange={(e) => updateField("subject", e.target.value)}
                                        placeholder="Welcome to Orqiva"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Body
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={config.body || ""}
                                        onChange={(e) => updateField("body", e.target.value)}
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "http_request" && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        HTTP Method
                                    </label>
                                    <select
                                        value={config.method || "POST"}
                                        onChange={(e) => updateField("method", e.target.value)}
                                        className={INPUT_CLASS}
                                    >
                                        {HTTP_METHODS.map((m) => (
                                            <option key={m} value={m}>
                                                {m}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Request URL
                                    </label>
                                    <input
                                        type="text"
                                        value={config.url || ""}
                                        onChange={(e) => updateField("url", e.target.value)}
                                        placeholder="https://api.example.com/endpoint"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Headers (JSON)
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={config.headers || "{}"}
                                        onChange={(e) => updateField("headers", e.target.value)}
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Body (JSON)
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={config.body || "{}"}
                                        onChange={(e) => updateField("body", e.target.value)}
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "delay" && (
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Duration
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={config.duration ?? 5}
                                        onChange={(e) =>
                                            updateField("duration", Number(e.target.value))
                                        }
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Unit
                                    </label>
                                    <select
                                        value={config.unit || "minutes"}
                                        onChange={(e) => updateField("unit", e.target.value)}
                                        className={INPUT_CLASS}
                                    >
                                        <option value="seconds">Seconds</option>
                                        <option value="minutes">Minutes</option>
                                        <option value="hours">Hours</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {subtype === "log_message" && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Log Level
                                    </label>
                                    <select
                                        value={config.level || "info"}
                                        onChange={(e) => updateField("level", e.target.value)}
                                        className={INPUT_CLASS}
                                    >
                                        <option value="info">Info</option>
                                        <option value="warn">Warning</option>
                                        <option value="error">Error</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Message
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={config.message || ""}
                                        onChange={(e) => updateField("message", e.target.value)}
                                        placeholder="Workflow executed step..."
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "send_slack" && (
                            <div>
                                <label className="block text-xs text-zinc-300">
                                    Slack Message
                                </label>
                                <textarea
                                    rows={3}
                                    value={config.message || ""}
                                    onChange={(e) => updateField("message", e.target.value)}
                                    placeholder="New event: {{payload.status}}"
                                    className={INPUT_CLASS}
                                />
                            </div>
                        )}

                        {subtype === "send_discord" && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Bot Username
                                    </label>
                                    <input
                                        type="text"
                                        value={config.username || "Orqiva"}
                                        onChange={(e) => updateField("username", e.target.value)}
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Discord Message
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={config.message || ""}
                                        onChange={(e) => updateField("message", e.target.value)}
                                        placeholder="New event: {{payload.status}}"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "ai_prompt" && (
                            <>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        AI Provider
                                    </label>
                                    <select
                                        value={config.provider || "gemini"}
                                        onChange={(e) => updateField("provider", e.target.value)}
                                        className={INPUT_CLASS}
                                    >
                                        <option value="gemini">Google Gemini</option>
                                        <option value="openai">OpenAI</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Model (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={config.model || ""}
                                        onChange={(e) => updateField("model", e.target.value)}
                                        placeholder={
                                            (config.provider || "gemini") === "gemini"
                                                ? "gemini-2.5-flash"
                                                : "gpt-4o-mini"
                                        }
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block text-xs text-zinc-300">
                                            Output Format
                                        </label>
                                        <select
                                            value={config.responseFormat || "text"}
                                            onChange={(e) =>
                                                updateField("responseFormat", e.target.value)
                                            }
                                            className={INPUT_CLASS}
                                        >
                                            <option value="text">Text</option>
                                            <option value="json">Strict JSON</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs text-zinc-300">
                                            Temperature
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            max={2}
                                            step={0.1}
                                            value={config.temperature ?? 0.7}
                                            onChange={(e) =>
                                                updateField("temperature", Number(e.target.value))
                                            }
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        System Prompt (optional)
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={config.systemPrompt || ""}
                                        onChange={(e) =>
                                            updateField("systemPrompt", e.target.value)
                                        }
                                        placeholder="You are a concise assistant..."
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-zinc-300">
                                        Prompt
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={config.prompt || ""}
                                        onChange={(e) => updateField("prompt", e.target.value)}
                                        placeholder="Summarize this event: {{payload}}"
                                        className={INPUT_CLASS}
                                    />
                                    <p className="mt-1 text-[11px] text-zinc-500">
                                        Reference output downstream via{" "}
                                        <code className="text-zinc-300">
                                            {"{{steps." + (nodeName || "AI Prompt") + ".text}}"}
                                        </code>
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Panel Actions */}
                <div className="mt-6 space-y-2 border-t border-zinc-800 pt-4">
                    <button
                        type="submit"
                        className="w-full cursor-pointer rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                    >
                        Save Configuration
                    </button>

                    <button
                        type="button"
                        onClick={() => onDeleteNode(selectedNode.id)}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-400 transition hover:bg-red-500/20"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Node
                    </button>
                </div>
            </form>
        </aside>
    );
}

export default NodeConfigPanel;