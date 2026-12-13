import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    KeyRound,
    Mail,
    MessageSquare,
    Pencil,
    Plug,
    Plus,
    Sparkles,
    Trash2
} from "lucide-react";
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
    { id: "openai", label: "OpenAI", icon: Sparkles, description: "Run OpenAI GPT models inside AI Prompt workflow nodes." },
    { id: "custom_api", label: "Custom API Key", icon: KeyRound, description: "Store encrypted API keys for external services." }
];

const INPUT_CLASS =
    "mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none";

function getProviderMeta(providerId) {
    return (
        PROVIDERS.find((p) => p.id === providerId) ||
        PROVIDERS[PROVIDERS.length - 1]
    );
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

    const loadIntegrations = useCallback(async () => {
        if (!selectedWorkspaceId) return;
        setLoading(true);
        setError("");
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
        // Keep secret fields blank so user only types a new secret if replacing it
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
        } else if (nextProvider === "gemini") {
            setCreds({ default_model: "gemini-2.5-flash", api_key: "" });
        } else if (nextProvider === "openai") {
            setCreds({ default_model: "gpt-4o-mini", api_key: "" });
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
            await loadIntegrations();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    async function handleTest(item) {
        setTestingId(item.integration_id);
        setError("");
        setSuccess("");

        try {
            const data = await testIntegration(item.integration_id);
            setSuccess(data.message || "Connection verified.");
            await loadIntegrations();
        } catch (err) {
            setError(err.message);
            await loadIntegrations();
        } finally {
            setTestingId(null);
        }
    }

    async function handleDelete(item) {
        if (!window.confirm(`Disconnect this ${getProviderMeta(item.provider).label} integration?`)) {
            return;
        }
        setError("");
        setSuccess("");

        try {
            await deleteIntegration(item.integration_id);
            setSuccess("Integration disconnected.");
            await loadIntegrations();
        } catch (err) {
            setError(err.message);
        }
    }

    return (
        <div>
            <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm text-zinc-500">WORKSPACE / INTEGRATIONS</p>
                    <h2 className="mt-2 text-3xl font-bold">Integrations</h2>
                    <p className="mt-2 text-zinc-400">
                        Connect external services and AI providers with AES-256-GCM encrypted credentials.
                    </p>
                </div>

                {canManage && selectedWorkspaceId && (
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                    >
                        <Plus className="h-4 w-4" />
                        Connect Integration
                    </button>
                )}
            </header>

            {error && (
                <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                    {error}
                </div>
            )}

            {success && (
                <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-400">
                    {success}
                </div>
            )}

            {/* Workspace Selector */}
            {workspaces.length > 0 && (
                <div className="mb-6 max-w-xs">
                    <label className="mb-1 block text-xs text-zinc-500">Workspace</label>
                    <select
                        value={selectedWorkspaceId}
                        onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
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
            {loading ? (
                <p className="text-sm text-zinc-400">Loading integrations...</p>
            ) : integrations.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center">
                    <Plug className="mx-auto h-10 w-10 text-zinc-600" />
                    <h3 className="mt-4 text-lg font-semibold">No integrations connected</h3>
                    <p className="mt-2 text-sm text-zinc-400">
                        Connect SMTP, Slack, Discord, Google Gemini, OpenAI, or custom API keys for your workspace.
                    </p>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {integrations.map((item) => {
                        const meta = getProviderMeta(item.provider);
                        const Icon = meta.icon;
                        const isConnected = item.connection_status === "connected";

                        return (
                            <article
                                key={item.integration_id}
                                className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-5"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className="rounded-lg bg-blue-500/15 p-2 text-blue-400">
                                                <Icon className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-semibold text-white">
                                                    {item.credentials?.label || meta.label}
                                                </h3>
                                                <p className="text-xs text-zinc-500">{meta.label}</p>
                                            </div>
                                        </div>

                                        <span
                                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                                                isConnected
                                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                                    : "border-zinc-700 bg-zinc-800 text-zinc-400"
                                            }`}
                                        >
                                            {item.connection_status}
                                        </span>
                                    </div>

                                    <div className="mt-4 space-y-1 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-400">
                                        {Object.entries(item.credentials || {}).map(([k, v]) => (
                                            <div key={k} className="flex justify-between gap-2">
                                                <span className="capitalize text-zinc-500">
                                                    {k.replace(/_/g, " ")}:
                                                </span>
                                                <span className="truncate font-mono text-zinc-200">
                                                    {String(v)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {canManage && (
                                    <div className="mt-4 flex items-center gap-2 border-t border-zinc-800 pt-4">
                                        <button
                                            type="button"
                                            disabled={testingId === item.integration_id}
                                            onClick={() => handleTest(item)}
                                            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                                        >
                                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                            {testingId === item.integration_id ? "Testing..." : "Test"}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => openEditModal(item)}
                                            className="cursor-pointer rounded-lg border border-zinc-700 p-1.5 text-zinc-300 hover:bg-zinc-800"
                                            title="Edit credentials"
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDelete(item)}
                                            className="cursor-pointer rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10"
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
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
                    <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                        <h3 className="text-lg font-semibold text-white">
                            {editingItem ? "Edit Integration" : "Connect Integration"}
                        </h3>

                        <form onSubmit={handleSave} className="mt-5 space-y-4">
                            {!editingItem && (
                                <div>
                                    <label className="block text-xs text-zinc-300">Provider</label>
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
                                            <label className="block text-xs text-zinc-300">SMTP Host</label>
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
                                            <label className="block text-xs text-zinc-300">Port</label>
                                            <input
                                                type="number"
                                                value={creds.port || "587"}
                                                onChange={(e) => setCreds({ ...creds, port: e.target.value })}
                                                className={INPUT_CLASS}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs text-zinc-300">Username / Email</label>
                                        <input
                                            type="text"
                                            required
                                            value={creds.user || ""}
                                            onChange={(e) => setCreds({ ...creds, user: e.target.value })}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-zinc-300">
                                            Password {editingItem ? "(leave blank to keep existing)" : ""}
                                        </label>
                                        <input
                                            type="password"
                                            required={!editingItem}
                                            value={creds.pass || ""}
                                            onChange={(e) => setCreds({ ...creds, pass: e.target.value })}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-zinc-300">From Address (optional)</label>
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
                                        <label className="block text-xs text-zinc-300">Channel Name</label>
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
                                        <label className="block text-xs text-zinc-300">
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

                            {(provider === "gemini" || provider === "openai") && (
                                <>
                                    <div>
                                        <label className="block text-xs text-zinc-300">
                                            Default Model (optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={creds.default_model || ""}
                                            onChange={(e) =>
                                                setCreds({ ...creds, default_model: e.target.value })
                                            }
                                            placeholder={
                                                provider === "gemini"
                                                    ? "gemini-2.5-flash"
                                                    : "gpt-4o-mini"
                                            }
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-zinc-300">
                                            API Key {editingItem ? "(leave blank to keep existing)" : ""}
                                        </label>
                                        <input
                                            type="password"
                                            required={!editingItem}
                                            value={creds.api_key || ""}
                                            onChange={(e) =>
                                                setCreds({ ...creds, api_key: e.target.value })
                                            }
                                            placeholder={
                                                provider === "gemini" ? "AIza..." : "sk-..."
                                            }
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </>
                            )}

                            {provider === "custom_api" && (
                                <>
                                    <div>
                                        <label className="block text-xs text-zinc-300">Service Label</label>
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
                                        <label className="block text-xs text-zinc-300">Base URL (optional)</label>
                                        <input
                                            type="url"
                                            value={creds.base_url || ""}
                                            onChange={(e) => setCreds({ ...creds, base_url: e.target.value })}
                                            placeholder="https://api.stripe.com/v1"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-zinc-300">
                                            API Key {editingItem ? "(leave blank to keep existing)" : ""}
                                        </label>
                                        <input
                                            type="password"
                                            required={!editingItem}
                                            value={creds.api_key || ""}
                                            onChange={(e) => setCreds({ ...creds, api_key: e.target.value })}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </>
                            )}

                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                                >
                                    {submitting ? "Saving..." : "Save Integration"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default IntegrationsPage;