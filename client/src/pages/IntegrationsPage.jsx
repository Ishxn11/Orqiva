import { useCallback, useEffect, useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    KeyRound,
    Mail,
    MessageSquare,
    Pencil,
    Plug,
    Plus,
    Sparkles,
    Trash2,
    X
} from "lucide-react";
import ConfirmModal from "../components/ConfirmModal";
import PasswordInput from "../components/PasswordInput";
import {
    createIntegration,
    deleteIntegration,
    getIntegrations,
    getWorkspaces,
    testIntegration,
    updateIntegration
} from "../services/api";

const PROVIDERS = [
    { id: "smtp", label: "SMTP Email", icon: Mail, description: "Send workflow emails via your SMTP server." },
    { id: "slack", label: "Slack Webhook", icon: MessageSquare, description: "Post alerts into Slack channels." },
    { id: "discord", label: "Discord Webhook", icon: MessageSquare, description: "Send notifications to Discord servers." },
    { id: "gemini", label: "Google Gemini AI", icon: Sparkles, description: "Run Gemini models inside AI Prompt workflow nodes." },
    { id: "groq", label: "Groq AI", icon: Sparkles, description: "Ultra-fast inference with free-tier open models." },
    { id: "openrouter", label: "OpenRouter", icon: Sparkles, description: "Unified gateway with free-tier and multi-lab models." },
    { id: "openai", label: "OpenAI", icon: Sparkles, description: "Run OpenAI GPT models inside AI Prompt workflow nodes." },
    { id: "anthropic", label: "Anthropic Claude", icon: Sparkles, description: "Run Claude models inside AI Prompt workflow nodes." },
    { id: "custom_api", label: "Custom API Key", icon: KeyRound, description: "Store encrypted API keys for external services." }
];

const AI_PROVIDER_CONFIG = {
    gemini: {
        defaultModel: "gemini-2.5-flash",
        keyPlaceholder: "AIza...",
        modelHint: "e.g. gemini-2.5-flash"
    },
    groq: {
        defaultModel: "openai/gpt-oss-20b",
        keyPlaceholder: "gsk_...",
        modelHint: "e.g. openai/gpt-oss-20b, openai/gpt-oss-120b, or qwen/qwen3.8-27b"
    },
    openrouter: {
        defaultModel: "openrouter/free",
        keyPlaceholder: "sk-or-v1-...",
        modelHint: "Use openrouter/free for automatic free models, or any OpenRouter model ID"
    },
    openai: {
        defaultModel: "gpt-4o-mini",
        keyPlaceholder: "sk-...",
        modelHint: "e.g. gpt-4o-mini or gpt-4o"
    },
    anthropic: {
        defaultModel: "claude-sonnet-5-6",
        keyPlaceholder: "sk-ant-...",
        modelHint: "e.g. claude-haiku-5-5, claude-sonnet-5-6, or claude-opus-5-6"
    }
};

const INPUT_CLASS =
    "mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder-zinc-400 transition focus:border-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-zinc-500";

function getProviderMeta(providerId) {
    return (
        PROVIDERS.find((p) => p.id === providerId) ||
        PROVIDERS[PROVIDERS.length - 1]
    );
}

function isAiProvider(providerId) {
    return Object.prototype.hasOwnProperty.call(AI_PROVIDER_CONFIG, providerId);
}

function IntegrationsPage() {
    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
    const [workspaceRole, setWorkspaceRole] = useState("member");

    const [integrations, setIntegrations] = useState([]);
    const [loading, setLoading] = useState(true);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [provider, setProvider] = useState("smtp");
    const [creds, setCreds] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [testingId, setTestingId] = useState(null);
    const [testFeedback, setTestFeedback] = useState({});

    const [integrationToDelete, setIntegrationToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const canManage = workspaceRole === "owner" || workspaceRole === "admin";

    useEffect(() => {
        async function loadWorkspaces() {
            try {
                const data = await getWorkspaces();
                setWorkspaces(data.workspaces);
                if (data.workspaces.length > 0) {
                    setSelectedWorkspaceId(String(data.workspaces[0].workspace_id));
                } else {
                    setLoading(false);
                }
            } catch (err) {
                setError(err.message);
                setLoading(false);
            }
        }

        loadWorkspaces();
    }, []);

    const loadIntegrations = useCallback(async ({ clearError = true } = {}) => {
        if (!selectedWorkspaceId) return;
        setLoading(true);
        if (clearError) setError("");
        try {
            const data = await getIntegrations(selectedWorkspaceId);
            setIntegrations(data.integrations);
            setWorkspaceRole(data.workspaceRole || "member");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [selectedWorkspaceId]);

    useEffect(() => {
        setTestFeedback({});
        loadIntegrations();
    }, [loadIntegrations]);

    function openCreateModal() {
        setEditingItem(null);
        setProvider("smtp");
        setCreds({ host: "", port: "587", user: "", pass: "", from: "" });
        setModalOpen(true);
    }

    function openEditModal(item) {
        setEditingItem(item);
        setProvider(item.provider);
        setCreds({
            ...item.credentials,
            pass: "",
            webhook_url: "",
            api_key: ""
        });
        setModalOpen(true);
    }

    function handleProviderChange(nextProvider) {
        setProvider(nextProvider);
        if (nextProvider === "smtp") {
            setCreds({ host: "", port: "587", user: "", pass: "", from: "" });
        } else if (nextProvider === "slack" || nextProvider === "discord") {
            setCreds({ channel_name: "", webhook_url: "" });
        } else if (isAiProvider(nextProvider)) {
            setCreds({
                default_model: AI_PROVIDER_CONFIG[nextProvider].defaultModel,
                api_key: ""
            });
        } else {
            setCreds({ label: "", base_url: "", api_key: "" });
        }
    }

    async function handleSave(e) {
        e.preventDefault();
        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            if (editingItem) {
                await updateIntegration(editingItem.integration_id, { credentials: creds });
                setSuccess("Integration updated and encrypted.");
            } else {
                await createIntegration({
                    workspace_id: selectedWorkspaceId,
                    provider,
                    credentials: creds
                });
                setSuccess("Integration connected and encrypted.");
            }
            setModalOpen(false);
            await loadIntegrations({ clearError: false });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    async function handleTest(item) {
        const id = item.integration_id;
        setTestingId(id);
        setError("");
        setSuccess("");
        setTestFeedback((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
        });

        try {
            const data = await testIntegration(id);
            const message = data.message || "Connection verified.";
            setSuccess(message);
            setTestFeedback((prev) => ({ ...prev, [id]: { ok: true, message } }));
            await loadIntegrations({ clearError: false });
        } catch (err) {
            const message = err.message || "Connection test failed.";
            setError(message);
            setTestFeedback((prev) => ({ ...prev, [id]: { ok: false, message } }));
            await loadIntegrations({ clearError: false });
        } finally {
            setTestingId(null);
        }
    }

    function handleDelete(item) {
        setIntegrationToDelete(item);
    }

    async function confirmDeleteIntegration() {
        if (!integrationToDelete) return;
        setDeleting(true);
        setError("");
        setSuccess("");

        try {
            await deleteIntegration(integrationToDelete.integration_id);
            setSuccess("Integration disconnected.");
            setIntegrationToDelete(null);
            await loadIntegrations({ clearError: false });
        } catch (err) {
            setError(err.message);
        } finally {
            setDeleting(false);
        }
    }

    const aiMeta = isAiProvider(provider) ? AI_PROVIDER_CONFIG[provider] : null;

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            <header className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end dark:border-zinc-800">
                <div>
                    <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                        System / Integrations
                    </p>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                        Integrations
                    </h1>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                        Connect external services and AI providers with AES-256-GCM encrypted credentials.
                    </p>
                </div>

                {canManage && selectedWorkspaceId && (
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="orq-press inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        <Plus className="h-4 w-4" />
                        Connect Integration
                    </button>
                )}
            </header>

            {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {success && (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{success}</span>
                </div>
            )}

            {/* Workspace Selector */}
            {workspaces.length > 0 && (
                <div className="max-w-xs">
                    <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Workspace
                    </label>
                    <select
                        value={selectedWorkspaceId}
                        onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500"
                    >
                        {workspaces.map((ws) => (
                            <option key={ws.workspace_id} value={ws.workspace_id}>
                                {ws.workspace_name} ({ws.role})
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* Integrations Grid */}
            {loading && integrations.length === 0 ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {[1, 2, 3].map((item) => (
                        <div
                            key={item}
                            className="orq-shimmer h-48 rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900/60"
                        />
                    ))}
                </div>
            ) : integrations.length === 0 ? (
                <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/60">
                    <Plug className="mx-auto h-9 w-9 text-zinc-400 dark:text-zinc-600" />
                    <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">
                        No integrations connected
                    </h3>
                    <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                        Connect SMTP, Slack, Discord, Gemini, Groq, OpenRouter, OpenAI, Claude, or custom API keys for your workspace.
                    </p>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {integrations.map((item) => {
                        const meta = getProviderMeta(item.provider);
                        const Icon = meta.icon;
                        const isConnected = item.connection_status === "connected";
                        const feedback = testFeedback[item.integration_id];

                        return (
                            <article
                                key={item.integration_id}
                                className="orq-card-lift flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-blue-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-blue-400">
                                                <Icon className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                                    {item.credentials?.label || meta.label}
                                                </h3>
                                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                                    {meta.label}
                                                </p>
                                            </div>
                                        </div>

                                        <span
                                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                                                isConnected
                                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                                    : "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
                                            }`}
                                        >
                                            {item.connection_status}
                                        </span>
                                    </div>

                                    <div className="mt-4 space-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/80">
                                        {Object.entries(item.credentials || {}).map(([k, v]) => (
                                            <div key={k} className="flex justify-between gap-2">
                                                <span className="capitalize text-zinc-500 dark:text-zinc-400">
                                                    {k.replace(/_/g, " ")}:
                                                </span>
                                                <span className="truncate font-mono text-zinc-800 dark:text-zinc-200">
                                                    {String(v)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {feedback && (
                                        <div
                                            className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                                                feedback.ok
                                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                                    : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                                            }`}
                                        >
                                            {feedback.ok ? (
                                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                            ) : (
                                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                            )}
                                            <span>{feedback.message}</span>
                                        </div>
                                    )}
                                </div>

                                {canManage && (
                                    <div className="mt-4 flex items-center gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                                        <button
                                            type="button"
                                            disabled={testingId === item.integration_id}
                                            onClick={() => handleTest(item)}
                                            className="orq-press inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                        >
                                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                            {testingId === item.integration_id ? "Testing..." : "Test"}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => openEditModal(item)}
                                            className="orq-press cursor-pointer rounded-lg border border-zinc-300 bg-white p-1.5 text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                                            title="Edit credentials"
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDelete(item)}
                                            className="orq-press cursor-pointer rounded-lg border border-red-500/30 p-1.5 text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                                            title="Disconnect"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Connect / Edit Modal */}
            {modalOpen && (
                <div
                    className="orq-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-[2px]"
                    onClick={() => setModalOpen(false)}
                >
                    <div
                        className="orq-modal-in w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                                {editingItem ? "Edit Integration" : "Connect Integration"}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                aria-label="Close modal"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="mt-5 space-y-4">
                            {!editingItem && (
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                        Provider
                                    </label>
                                    <select
                                        value={provider}
                                        onChange={(e) => handleProviderChange(e.target.value)}
                                        className={INPUT_CLASS}
                                    >
                                        {PROVIDERS.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {provider === "smtp" && (
                                <>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="col-span-2">
                                            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                                SMTP Host
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={creds.host || ""}
                                                onChange={(e) => setCreds({ ...creds, host: e.target.value })}
                                                placeholder="smtp.gmail.com"
                                                className={INPUT_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                                Port
                                            </label>
                                            <input
                                                type="number"
                                                value={creds.port || "587"}
                                                onChange={(e) => setCreds({ ...creds, port: e.target.value })}
                                                className={INPUT_CLASS}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Username / Email
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={creds.user || ""}
                                            onChange={(e) => setCreds({ ...creds, user: e.target.value })}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Password {editingItem ? "(leave blank to keep existing)" : ""}
                                        </label>
                                        <div className="mt-1.5">
                                            <PasswordInput
                                                required={!editingItem}
                                                value={creds.pass || ""}
                                                onChange={(e) => setCreds({ ...creds, pass: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            From Address (optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={creds.from || ""}
                                            onChange={(e) => setCreds({ ...creds, from: e.target.value })}
                                            placeholder="Orqiva <noreply@orqiva.dev>"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </>
                            )}

                            {(provider === "slack" || provider === "discord") && (
                                <>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Channel Name
                                        </label>
                                        <input
                                            type="text"
                                            value={creds.channel_name || ""}
                                            onChange={(e) =>
                                                setCreds({ ...creds, channel_name: e.target.value })
                                            }
                                            placeholder="#alerts"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Webhook URL {editingItem ? "(leave blank to keep existing)" : ""}
                                        </label>
                                        <input
                                            type="url"
                                            required={!editingItem}
                                            value={creds.webhook_url || ""}
                                            onChange={(e) =>
                                                setCreds({ ...creds, webhook_url: e.target.value })
                                            }
                                            placeholder="https://hooks.slack.com/services/..."
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </>
                            )}

                            {aiMeta && (
                                <>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Default Model (optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={creds.default_model || ""}
                                            onChange={(e) =>
                                                setCreds({ ...creds, default_model: e.target.value })
                                            }
                                            placeholder={aiMeta.defaultModel}
                                            className={INPUT_CLASS}
                                        />
                                        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                                            {aiMeta.modelHint}
                                        </p>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            API Key {editingItem ? "(leave blank to keep existing)" : ""}
                                        </label>
                                        <div className="mt-1.5">
                                            <PasswordInput
                                                required={!editingItem}
                                                value={creds.api_key || ""}
                                                onChange={(e) =>
                                                    setCreds({ ...creds, api_key: e.target.value })
                                                }
                                                placeholder={aiMeta.keyPlaceholder}
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            {provider === "custom_api" && (
                                <>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Service Label
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={creds.label || ""}
                                            onChange={(e) => setCreds({ ...creds, label: e.target.value })}
                                            placeholder="e.g., Stripe"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Base URL (optional)
                                        </label>
                                        <input
                                            type="url"
                                            value={creds.base_url || ""}
                                            onChange={(e) => setCreds({ ...creds, base_url: e.target.value })}
                                            placeholder="https://api.stripe.com/v1"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            API Key {editingItem ? "(leave blank to keep existing)" : ""}
                                        </label>
                                        <div className="mt-1.5">
                                            <PasswordInput
                                                required={!editingItem}
                                                value={creds.api_key || ""}
                                                onChange={(e) => setCreds({ ...creds, api_key: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            <div className="flex justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="orq-press cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {submitting ? "Saving..." : "Save Integration"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                open={Boolean(integrationToDelete)}
                title="Disconnect integration?"
                message={
                    integrationToDelete
                        ? `Disconnect "${integrationToDelete.credentials?.label || getProviderMeta(integrationToDelete.provider).label}"? Workflows using this integration will fail until reconnected.`
                        : ""
                }
                confirmLabel="Disconnect"
                loading={deleting}
                onCancel={() => setIntegrationToDelete(null)}
                onConfirm={confirmDeleteIntegration}
            />
        </div>
    );
}

export default IntegrationsPage;
