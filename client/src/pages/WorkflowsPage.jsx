import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    AlertCircle,
    ArrowRight,
    CheckCircle2,
    Clock,
    Cpu,
    FileEdit,
    GitBranch,
    Layers,
    Loader2,
    Pencil,
    Play,
    Plus,
    Power,
    PowerOff,
    Search,
    Sparkles,
    Trash2,
    Workflow,
    X
} from "lucide-react";
import {
    activateWorkflow,
    createWorkflow,
    deactivateWorkflow,
    deleteWorkflow,
    getWorkflows,
    getWorkspaces,
    updateWorkflow
} from "../services/api";
import { WORKFLOW_TEMPLATES } from "../data/workflowTemplates";

const STATUS_STYLES = {
    active: {
        badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        dot: "bg-emerald-500",
        accent: "bg-emerald-500"
    },
    draft: {
        badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
        dot: "bg-amber-500",
        accent: "bg-amber-500"
    },
    inactive: {
        badge: "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
        dot: "bg-zinc-400",
        accent: "bg-zinc-400 dark:bg-zinc-600"
    }
};

const TEMPLATE_BADGE_STYLES = {
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    violet: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400",
    blue: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400"
};

function formatDate(isoString) {
    if (!isoString) return "—";
    return new Date(isoString).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function WorkflowsPage() {
    const navigate = useNavigate();

    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
    const [workspaceRole, setWorkspaceRole] = useState("member");

    const [workflows, setWorkflows] = useState([]);
    const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);
    const [loadingWorkflows, setLoadingWorkflows] = useState(false);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [sortBy, setSortBy] = useState("updated_desc");

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newName, setNewName] = useState("");
    const [newDescription, setNewDescription] = useState("");
    const [creating, setCreating] = useState(false);

    const [showTemplates, setShowTemplates] = useState(true);
    const [creatingTemplateId, setCreatingTemplateId] = useState(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        if (!showCreateModal) return;
        function onKeyDown(e) {
            if (e.key === "Escape") setShowCreateModal(false);
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [showCreateModal]);

    useEffect(() => {
        async function loadWorkspaces() {
            setLoadingWorkspaces(true);
            setError("");
            try {
                const data = await getWorkspaces();
                setWorkspaces(data.workspaces);
                if (data.workspaces.length > 0) {
                    setSelectedWorkspaceId(String(data.workspaces[0].workspace_id));
                }
            } catch (err) {
                setError(err.message);
            } finally {
                setLoadingWorkspaces(false);
            }
        }

        loadWorkspaces();
    }, []);

    const loadWorkflows = useCallback(async ({ clearError = true } = {}) => {
        if (!selectedWorkspaceId) {
            setWorkflows([]);
            return;
        }

        setLoadingWorkflows(true);
        if (clearError) setError("");
        try {
            const data = await getWorkflows({
                workspaceId: selectedWorkspaceId,
                search,
                status: statusFilter,
                sort: sortBy
            });
            setWorkflows(data.workflows);
            setWorkspaceRole(data.workspaceRole || "member");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingWorkflows(false);
        }
    }, [selectedWorkspaceId, search, statusFilter, sortBy]);

    useEffect(() => {
        loadWorkflows();
    }, [loadWorkflows]);

    async function handleCreateWorkflow(e) {
        e.preventDefault();
        if (!selectedWorkspaceId) return;

        setCreating(true);
        setError("");
        setSuccess("");

        try {
            const data = await createWorkflow({
                workspace_id: selectedWorkspaceId,
                name: newName,
                description: newDescription
            });
            setShowCreateModal(false);
            setNewName("");
            setNewDescription("");
            navigate(`/workflows/${data.workflow.workflow_id}/edit`);
        } catch (err) {
            setError(err.message);
        } finally {
            setCreating(false);
        }
    }

    async function handleUseTemplate(template) {
        if (!selectedWorkspaceId || creatingTemplateId) return;

        setCreatingTemplateId(template.id);
        setError("");
        setSuccess("");

        try {
            const created = await createWorkflow({
                workspace_id: selectedWorkspaceId,
                name: template.name,
                description: template.summary
            });

            const workflowId = created.workflow.workflow_id;

            await updateWorkflow(workflowId, {
                name: template.name,
                description: template.summary,
                nodes: template.nodes,
                edges: template.edges
            });

            navigate(`/workflows/${workflowId}/edit`);
        } catch (err) {
            setError(err.message || "Could not create workflow from template.");
        } finally {
            setCreatingTemplateId(null);
        }
    }

    async function handleToggleActive(wf) {
        setError("");
        setSuccess("");

        try {
            if (wf.status === "active") {
                await deactivateWorkflow(wf.workflow_id);
                setSuccess(`"${wf.name}" deactivated.`);
            } else {
                await activateWorkflow(wf.workflow_id);
                setSuccess(`"${wf.name}" activated.`);
            }
            await loadWorkflows({ clearError: false });
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleDelete(wf) {
        if (!window.confirm(`Delete workflow "${wf.name}"? This cannot be undone.`)) {
            return;
        }

        setError("");
        setSuccess("");

        try {
            await deleteWorkflow(wf.workflow_id);
            setSuccess(`"${wf.name}" deleted.`);
            await loadWorkflows({ clearError: false });
        } catch (err) {
            setError(err.message);
        }
    }

    const canDelete = workspaceRole === "owner" || workspaceRole === "admin";
    const activeCount = workflows.filter((w) => w.status === "active").length;
    const draftCount = workflows.filter((w) => w.status === "draft").length;
    const totalNodes = workflows.reduce((sum, w) => sum + Number(w.node_count || 0), 0);

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            {/* Header */}
            <header className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end dark:border-zinc-800">
                <div>
                    <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                        Platform / Workflows
                    </p>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                        Workflows
                    </h1>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                        Start from a ready-made template or build a custom automation from scratch.
                    </p>
                </div>

                {selectedWorkspaceId && (
                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setShowTemplates((prev) => !prev)}
                            className="orq-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                            <Layers className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                            {showTemplates ? "Hide Templates" : "Starter Templates"}
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowCreateModal(true)}
                            className="orq-press inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-500"
                        >
                            <Plus className="h-4 w-4" />
                            Blank Workflow
                        </button>
                    </div>
                )}
            </header>

            {/* Feedback Banners */}
            {error && (
                <div className="orq-modal-in flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {success && (
                <div className="orq-modal-in flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="orq-success-pop mt-0.5 h-4 w-4 shrink-0" />
                    <span>{success}</span>
                </div>
            )}

            {loadingWorkspaces ? (
                <div className="grid gap-4 sm:grid-cols-3">
                    {[1, 2, 3].map((n) => (
                        <div
                            key={n}
                            className="orq-shimmer h-24 rounded-xl border border-zinc-200 dark:border-zinc-800"
                        />
                    ))}
                </div>
            ) : workspaces.length === 0 ? (
                <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/60">
                    <GitBranch className="mx-auto h-9 w-9 text-zinc-400 dark:text-zinc-600" />
                    <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">
                        No workspace found
                    </h3>
                    <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                        Create a workspace first before building workflows.
                    </p>
                    <button
                        type="button"
                        onClick={() => navigate("/workspaces")}
                        className="orq-press mt-5 cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                    >
                        Go to Workspaces
                    </button>
                </div>
            ) : (
                <>
                    {/* 1-Click Starter Templates (Hick's Law: 3 curated options) */}
                    {showTemplates && (
                        <section className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                    <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                                        Start in one click
                                    </h2>
                                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                        — pre-wired graphs you can edit and run immediately
                                    </span>
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-3">
                                {WORKFLOW_TEMPLATES.map((tpl, index) => {
                                    const isBusy = creatingTemplateId === tpl.id;
                                    const badgeStyle =
                                        TEMPLATE_BADGE_STYLES[tpl.badgeTone] ||
                                        TEMPLATE_BADGE_STYLES.blue;

                                    return (
                                        <article
                                            key={tpl.id}
                                            style={{ "--stagger-i": index }}
                                            className="orq-stagger orq-card-lift flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-2xs hover:border-blue-500/40 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-blue-500/40"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between gap-2">
                                                    <span
                                                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                                                    >
                                                        {tpl.badge}
                                                    </span>
                                                    <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                                                        {tpl.estimatedNodes} nodes
                                                    </span>
                                                </div>

                                                <h3 className="mt-3 text-sm font-semibold text-zinc-950 dark:text-white">
                                                    {tpl.name}
                                                </h3>

                                                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                                                    {tpl.summary}
                                                </p>

                                                {/* Step Flow Preview */}
                                                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                                                    {tpl.steps.map((step, sIdx) => (
                                                        <span
                                                            key={step}
                                                            className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400"
                                                        >
                                                            <span className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                                                                {step}
                                                            </span>
                                                            {sIdx < tpl.steps.length - 1 && (
                                                                <span className="text-zinc-300 dark:text-zinc-600">
                                                                    →
                                                                </span>
                                                            )}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="mt-4 border-t border-zinc-100 pt-3.5 dark:border-zinc-800/80">
                                                <button
                                                    type="button"
                                                    disabled={Boolean(creatingTemplateId)}
                                                    onClick={() => handleUseTemplate(tpl)}
                                                    className="orq-press orq-arrow-group inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-900 hover:border-blue-500/40 hover:bg-blue-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700/80 dark:bg-zinc-800/70 dark:text-zinc-100 dark:hover:border-blue-500 dark:hover:bg-blue-600 dark:hover:text-white"
                                                >
                                                    {isBusy ? (
                                                        <>
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            Setting up canvas…
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Play className="h-3 w-3" />
                                                            Use Template
                                                            <ArrowRight className="orq-arrow h-3.5 w-3.5" />
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Summary Strip */}
                    <section className="grid gap-4 sm:grid-cols-3">
                        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    Visible Workflows
                                </span>
                                <Workflow className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            </div>
                            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                                {workflows.length}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                {totalNodes} total configured nodes
                            </p>
                        </div>

                        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    Active Live
                                </span>
                                <Power className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                                {activeCount}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                Listening for webhooks & schedules
                            </p>
                        </div>

                        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    In Draft
                                </span>
                                <FileEdit className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            </div>
                            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                                {draftCount}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                Ready to edit & activate
                            </p>
                        </div>
                    </section>

                    {/* Controls Bar */}
                    <section className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 md:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <div className="md:col-span-3">
                            <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                Workspace
                            </label>
                            <select
                                value={selectedWorkspaceId}
                                onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                            >
                                {workspaces.map((ws) => (
                                    <option key={ws.workspace_id} value={ws.workspace_id}>
                                        {ws.workspace_name} ({ws.role})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-5">
                            <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                Search
                            </label>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search by name or description..."
                                    className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm text-zinc-950 placeholder-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                Status
                            </label>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                            >
                                <option value="all">All Statuses</option>
                                <option value="draft">Draft</option>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                Sort By
                            </label>
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                            >
                                <option value="updated_desc">Last Updated</option>
                                <option value="created_desc">Newest Created</option>
                                <option value="updated_asc">Oldest Updated</option>
                                <option value="name_asc">Name (A–Z)</option>
                            </select>
                        </div>
                    </section>

                    {/* Workflows Grid */}
                    {loadingWorkflows ? (
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {[1, 2, 3].map((n) => (
                                <div
                                    key={n}
                                    className="orq-shimmer h-52 rounded-xl border border-zinc-200 dark:border-zinc-800"
                                />
                            ))}
                        </div>
                    ) : workflows.length === 0 ? (
                        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/60">
                            <GitBranch className="mx-auto h-9 w-9 text-zinc-400 dark:text-zinc-600" />
                            <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">
                                No workflows match your filters
                            </h3>
                            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                                Pick a starter template above or create a blank canvas.
                            </p>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(true)}
                                className="orq-press mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                            >
                                <Plus className="h-4 w-4" />
                                Blank Workflow
                            </button>
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {workflows.map((wf, index) => {
                                const style = STATUS_STYLES[wf.status] || STATUS_STYLES.draft;
                                return (
                                    <article
                                        key={wf.workflow_id}
                                        style={{ "--stagger-i": index }}
                                        className="orq-stagger orq-card-lift group relative flex flex-col justify-between overflow-hidden rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
                                    >
                                        {/* Top Status Accent Bar */}
                                        <div className={`absolute inset-x-0 top-0 h-[2px] ${style.accent}`} />

                                        <div>
                                            <div className="flex items-start justify-between gap-3">
                                                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                                    {wf.name}
                                                </h3>
                                                <span
                                                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${style.badge}`}
                                                >
                                                    <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                                                    {wf.status}
                                                </span>
                                            </div>

                                            <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                                                {wf.description || "No description provided."}
                                            </p>
                                        </div>

                                        <div className="mt-4 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
                                            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                                                <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                                    <Cpu className="h-3 w-3" />
                                                    {wf.node_count} {Number(wf.node_count) === 1 ? "node" : "nodes"}
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-[11px] tabular-nums">
                                                    <Clock className="h-3 w-3" />
                                                    Updated {formatDate(wf.updated_at)}
                                                </span>
                                            </div>

                                            <div className="mt-3.5 flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        navigate(`/workflows/${wf.workflow_id}/edit`)
                                                    }
                                                    className="orq-press inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                    Edit Canvas
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleActive(wf)}
                                                    className={`orq-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                                                        wf.status === "active"
                                                            ? "border-amber-500/30 bg-amber-500/5 text-amber-700 hover:bg-amber-500/15 dark:text-amber-400"
                                                            : "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
                                                    }`}
                                                >
                                                    {wf.status === "active" ? (
                                                        <>
                                                            <PowerOff className="h-3.5 w-3.5" />
                                                            Deactivate
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Power className="h-3.5 w-3.5" />
                                                            Activate
                                                        </>
                                                    )}
                                                </button>

                                                {canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(wf)}
                                                        title="Delete workflow"
                                                        className="orq-press cursor-pointer rounded-lg border border-red-500/30 p-2 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* Create Blank Workflow Modal */}
            {showCreateModal && (
                <div
                    className="orq-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-[2px]"
                    onClick={() => setShowCreateModal(false)}
                >
                    <div
                        className="orq-modal-in w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                                    Create New Workflow
                                </h3>
                                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                    Name your automation, then design it in the visual canvas.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                aria-label="Close modal"
                                className="orq-press inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateWorkflow} className="mt-5 space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                    Workflow Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    autoFocus
                                    maxLength={150}
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="e.g., Customer Onboarding Flow"
                                    className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                    Description (optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={newDescription}
                                    onChange={(e) => setNewDescription(e.target.value)}
                                    placeholder="What does this workflow automate?"
                                    className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-blue-500"
                                />
                            </div>

                            <div className="flex justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="orq-press cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={creating}
                                    className="orq-press cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                                >
                                    {creating ? "Creating..." : "Create & Open Editor"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default WorkflowsPage;
