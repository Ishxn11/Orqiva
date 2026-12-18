import { useEffect, useState } from "react";
import {
    AlertCircle,
    Check,
    Copy,
    SlidersHorizontal,
    Sparkles,
    Trash2
} from "lucide-react";
import { validateSingleNode } from "../../utils/workflowValidator";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const CONDITION_OPERATORS = [
    { value: "equals", label: "Equals" },
    { value: "not_equals", label: "Not Equals" },
    { value: "greater_than", label: "Greater Than" },
    { value: "less_than", label: "Less Than" },
    { value: "contains", label: "Contains" }
];

const TYPE_PILL_STYLES = {
    trigger: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    condition: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    action: "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-400",
    ai: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-400"
};

const INPUT_CLASS =
    "mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 transition focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500 dark:focus:bg-zinc-950";

const LABEL_CLASS = "block text-xs font-medium text-zinc-700 dark:text-zinc-300";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:5000").replace(/\/+$/, "");

function NodeConfigPanel({ workflowId, selectedNode, onSaveConfig, onDeleteNode }) {
    const [nodeName, setNodeName] = useState("");
    const [description, setDescription] = useState("");
    const [config, setConfig] = useState({});
    const [errors, setErrors] = useState([]);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [copiedWebhook, setCopiedWebhook] = useState(false);
    const [copiedVar, setCopiedVar] = useState(false);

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
            <aside className="flex h-full w-72 shrink-0 flex-col border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                {/* Aligned h-11 Header (matches Node Library header line) */}
                <div className="flex h-11 shrink-0 items-center border-b border-zinc-200 px-4 dark:border-zinc-800">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                        Inspector
                    </h2>
                </div>
                <div className="flex flex-1 flex-col items-center justify-center p-5 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500">
                        <SlidersHorizontal className="h-4 w-4" />
                    </div>
                    <p className="mt-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        No node selected
                    </p>
                    <p className="mt-1 max-w-[200px] text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        Click any node on the canvas to edit its parameters, headers, or prompts.
                    </p>

                    <div className="mt-6 w-full space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-left text-[11px] text-zinc-500 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:text-zinc-400">
                        <div className="flex items-center justify-between">
                            <span>Save workflow</span>
                            <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                                Ctrl + S
                            </kbd>
                        </div>
                        <div className="flex items-center justify-between">
                            <span>Delete selection</span>
                            <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                                Del / Backspace
                            </kbd>
                        </div>
                    </div>
                </div>
                <div className="flex h-10 shrink-0 items-center justify-center border-t border-zinc-200 bg-zinc-50/70 px-4 text-[11px] text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-500">
                    Select a node to inspect
                </div>
            </aside>
        );
    }

    const { node_type, subtype } = selectedNode.data;
    const isAi = subtype === "ai_prompt" || subtype === "ai_action";
    const pillStyle = isAi
        ? TYPE_PILL_STYLES.ai
        : TYPE_PILL_STYLES[node_type] || TYPE_PILL_STYLES.action;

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

    const aiOutputTemplate = `{{steps.${nodeName || "AI Prompt"}.text}}`;

    return (
        <aside className="flex h-full w-72 shrink-0 flex-col border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            {/* Aligned h-11 Header */}
            <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-4 dark:border-zinc-800">
                <h2 className="truncate text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                    Inspector
                </h2>
                <span
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${pillStyle}`}
                >
                    {isAi ? "AI" : node_type}
                </span>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800/80 dark:bg-zinc-900/50">
                        <p className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                            {nodeName || "Configure Node"}
                        </p>
                        <p className="mt-0.5 text-[11px] capitalize text-zinc-500 dark:text-zinc-400">
                            {subtype.replace(/_/g, " ")}
                        </p>
                    </div>

                    {errors.length > 0 && (
                        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                            <ul className="space-y-1">
                                {errors.map((err) => (
                                    <li key={err}>{err}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {savedFeedback && (
                        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                            Configuration applied to node.
                        </div>
                    )}

                    {/* Common Fields */}
                    <div className="space-y-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                            General
                        </p>

                        <div>
                            <label className={LABEL_CLASS}>Node Name</label>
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
                            <label className={LABEL_CLASS}>Description</label>
                            <textarea
                                rows={2}
                                value={description}
                                onChange={(e) => {
                                    setDescription(e.target.value);
                                    setSavedFeedback(false);
                                }}
                                placeholder="Optional notes for this step…"
                                className={INPUT_CLASS}
                            />
                        </div>
                    </div>

                    {/* Subtype-Specific Configuration */}
                    <div className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                            Parameters
                        </p>

                        {subtype === "manual_trigger" && (
                            <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                                Manual Trigger starts this workflow on demand via the{" "}
                                <span className="font-medium text-zinc-800 dark:text-zinc-200">Run</span>{" "}
                                button. No extra parameters required.
                            </p>
                        )}

                        {subtype === "webhook_trigger" && (
                            <>
                                <div>
                                    <label className={LABEL_CLASS}>HTTP Method</label>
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
                                    <label className={LABEL_CLASS}>Webhook Path</label>
                                    <div className="mt-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                                Endpoint URL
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
                                                className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-blue-600 transition hover:bg-blue-500/10 dark:text-blue-400"
                                            >
                                                {copiedWebhook ? (
                                                    <>
                                                        <Check className="h-3 w-3 text-emerald-500" />
                                                        Copied
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy className="h-3 w-3" />
                                                        Copy
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                        <p className="mt-1 break-all font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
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
                                    <label className={LABEL_CLASS}>Cron Expression</label>
                                    <input
                                        type="text"
                                        value={config.cron || ""}
                                        onChange={(e) => updateField("cron", e.target.value)}
                                        placeholder="0 9 * * *"
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                    <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                                        5-part cron (e.g., <code className="font-mono">*/15 * * * *</code> = every 15 min)
                                    </p>
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Timezone</label>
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
                                    <label className={LABEL_CLASS}>Field</label>
                                    <input
                                        type="text"
                                        value={config.field || ""}
                                        onChange={(e) => updateField("field", e.target.value)}
                                        placeholder="payload.status"
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Operator</label>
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
                                    <label className={LABEL_CLASS}>Comparison Value</label>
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
                                    <label className={LABEL_CLASS}>To (Recipient)</label>
                                    <input
                                        type="text"
                                        value={config.to || ""}
                                        onChange={(e) => updateField("to", e.target.value)}
                                        placeholder="user@example.com"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Subject</label>
                                    <input
                                        type="text"
                                        value={config.subject || ""}
                                        onChange={(e) => updateField("subject", e.target.value)}
                                        placeholder="Welcome to Orqiva"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Body</label>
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
                                    <label className={LABEL_CLASS}>HTTP Method</label>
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
                                    <label className={LABEL_CLASS}>Request URL</label>
                                    <input
                                        type="text"
                                        value={config.url || ""}
                                        onChange={(e) => updateField("url", e.target.value)}
                                        placeholder="https://api.example.com/endpoint"
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Headers (JSON)</label>
                                    <textarea
                                        rows={2}
                                        spellCheck={false}
                                        value={config.headers || "{}"}
                                        onChange={(e) => updateField("headers", e.target.value)}
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Body (JSON)</label>
                                    <textarea
                                        rows={3}
                                        spellCheck={false}
                                        value={config.body || "{}"}
                                        onChange={(e) => updateField("body", e.target.value)}
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "delay" && (
                            <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                    <label className={LABEL_CLASS}>Duration</label>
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
                                    <label className={LABEL_CLASS}>Unit</label>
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
                                    <label className={LABEL_CLASS}>Log Level</label>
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
                                    <label className={LABEL_CLASS}>Message</label>
                                    <textarea
                                        rows={3}
                                        value={config.message || ""}
                                        onChange={(e) => updateField("message", e.target.value)}
                                        placeholder="Workflow executed step…"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </>
                        )}

                        {subtype === "send_slack" && (
                            <div>
                                <label className={LABEL_CLASS}>Slack Message</label>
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
                                    <label className={LABEL_CLASS}>Bot Username</label>
                                    <input
                                        type="text"
                                        value={config.username || "Orqiva"}
                                        onChange={(e) => updateField("username", e.target.value)}
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Discord Message</label>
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
                                    <label className={LABEL_CLASS}>AI Provider</label>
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
                                    <label className={LABEL_CLASS}>Model (optional)</label>
                                    <input
                                        type="text"
                                        value={config.model || ""}
                                        onChange={(e) => updateField("model", e.target.value)}
                                        placeholder={
                                            (config.provider || "gemini") === "gemini"
                                                ? "gemini-2.5-flash"
                                                : "gpt-4o-mini"
                                        }
                                        className={`${INPUT_CLASS} font-mono`}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <div>
                                        <label className={LABEL_CLASS}>Output Format</label>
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
                                        <label className={LABEL_CLASS}>Temperature</label>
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
                                    <label className={LABEL_CLASS}>System Prompt (optional)</label>
                                    <textarea
                                        rows={2}
                                        value={config.systemPrompt || ""}
                                        onChange={(e) =>
                                            updateField("systemPrompt", e.target.value)
                                        }
                                        placeholder="You are a concise assistant…"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Prompt</label>
                                    <textarea
                                        rows={4}
                                        value={config.prompt || ""}
                                        onChange={(e) => updateField("prompt", e.target.value)}
                                        placeholder="Summarize this event: {{payload}}"
                                        className={INPUT_CLASS}
                                    />
                                    <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-violet-500/20 bg-violet-500/5 px-2.5 py-1.5">
                                        <div className="flex min-w-0 items-center gap-1.5">
                                            <Sparkles className="h-3 w-3 shrink-0 text-violet-500" />
                                            <code className="truncate font-mono text-[10px] text-violet-700 dark:text-violet-300">
                                                {aiOutputTemplate}
                                            </code>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                navigator.clipboard.writeText(aiOutputTemplate);
                                                setCopiedVar(true);
                                                setTimeout(() => setCopiedVar(false), 1600);
                                            }}
                                            className="shrink-0 cursor-pointer text-[10px] font-semibold text-violet-600 hover:underline dark:text-violet-400"
                                        >
                                            {copiedVar ? "Copied" : "Copy var"}
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Sticky Panel Actions */}
                <div className="shrink-0 space-y-2 border-t border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/40">
                    <button
                        type="submit"
                        className="w-full cursor-pointer rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-500"
                    >
                        Apply Changes
                    </button>

                    <button
                        type="button"
                        onClick={() => onDeleteNode(selectedNode.id)}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-500/15 dark:text-red-400"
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
