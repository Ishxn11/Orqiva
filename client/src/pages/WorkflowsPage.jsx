import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    GitBranch,
    Pencil,
    Plus,
    Power,
    PowerOff,
    Search,
    Trash2
} from "lucide-react";
import {
    activateWorkflow,
    createWorkflow,
    deactivateWorkflow,
    deleteWorkflow,
    getWorkflows,
    getWorkspaces
} from "../services/api";

const STATUS_BADGES = {
    draft: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    active: "border-green-500/30 bg-green-500/10 text-green-400",
    inactive: "border-zinc-700 bg-zinc-800 text-zinc-400"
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

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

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

    const loadWorkflows = useCallback(async () => {
        if (!selectedWorkspaceId) {
            setWorkflows([]);
            return;
        }

        setLoadingWorkflows(true);
        setError("");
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
            await loadWorkflows();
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
            await loadWorkflows();
        } catch (err) {
            setError(err.message);
        }
    }

    const canDelete = workspaceRole === "owner" || workspaceRole === "admin";

    return (
        <div>
            <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm text-zinc-500">
                        AUTOMATION / WORKFLOWS
                    </p>
                    <h2 className="mt-2 text-3xl font-bold">
                        Workflows
                    </h2>
                    <p className="mt-2 text-zinc-400">
                        Build, organize, and manage visual automations in your workspace.
                    </p>
                </div>

                {selectedWorkspaceId && (
                    <button
                        type="button"
                        onClick={() => setShowCreateModal(true)}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                    >
                        <Plus className="h-4 w-4" />
                        Create Workflow
                    </button>
                )}
            </header>

            {error && (
                <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                    {error}
                </div>
            )}

            {success && (
                <div className="mb-6 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-400">
                    {success}
                </div>
            )}

            {loadingWorkspaces ? (
                <p className="text-sm text-zinc-400">Loading workspaces...</p>
            ) : workspaces.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center">
                    <GitBranch className="mx-auto h-10 w-10 text-zinc-600" />
                    <h3 className="mt-4 text-lg font-semibold">
                        No workspace found
                    </h3>
                    <p className="mt-2 text-sm text-zinc-400">
                        Create a workspace first before building workflows.
                    </p>
                    <button
                        type="button"
                        onClick={() => navigate("/workspaces")}
                        className="mt-5 cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                    >
                        Go to Workspaces
                    </button>
                </div>
            ) : (
                <>
                    {/* Controls Bar */}
                    <section className="mb-6 grid gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 md:grid-cols-12">
                        <div className="md:col-span-3">
                            <label className="mb-1 block text-xs text-zinc-500">
                                Workspace
                            </label>
                            <select
                                value={selectedWorkspaceId}
                                onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                            >
                                {workspaces.map((ws) => (
                                    <option key={ws.workspace_id} value={ws.workspace_id}>
                                        {ws.workspace_name} ({ws.role})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-5">
                            <label className="mb-1 block text-xs text-zinc-500">
                                Search
                            </label>
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search by name or description..."
                                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-1 block text-xs text-zinc-500">
                                Status
                            </label>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                            >
                                <option value="all">All Statuses</option>
                                <option value="draft">Draft</option>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-1 block text-xs text-zinc-500">
                                Sort By
                            </label>
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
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
                        <p className="text-sm text-zinc-400">Loading workflows...</p>
                    ) : workflows.length === 0 ? (
                        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center">
                            <GitBranch className="mx-auto h-10 w-10 text-zinc-600" />
                            <h3 className="mt-4 text-lg font-semibold">
                                No workflows match your filters
                            </h3>
                            <p className="mt-2 text-sm text-zinc-400">
                                Create a new workflow to start designing your automation canvas.
                            </p>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(true)}
                                className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                            >
                                <Plus className="h-4 w-4" />
                                Create Workflow
                            </button>
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {workflows.map((wf) => (
                                <article
                                    key={wf.workflow_id}
                                    className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-5 transition hover:border-zinc-700"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <h3 className="text-base font-semibold text-white">
                                                {wf.name}
                                            </h3>
                                            <span
                                                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                                                    STATUS_BADGES[wf.status] || STATUS_BADGES.draft
                                                }`}
                                            >
                                                {wf.status}
                                            </span>
                                        </div>

                                        <p className="mt-2 line-clamp-2 text-sm text-zinc-400">
                                            {wf.description || "No description provided."}
                                        </p>
                                    </div>

                                    <div className="mt-5 border-t border-zinc-800 pt-4">
                                        <div className="flex items-center justify-between text-xs text-zinc-500">
                                            <span>{wf.node_count} nodes</span>
                                            <span>Created {formatDate(wf.created_at)}</span>
                                        </div>
                                        <p className="mt-1 text-xs text-zinc-500">
                                            Updated {formatDate(wf.updated_at)}
                                        </p>

                                        <div className="mt-4 flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigate(`/workflows/${wf.workflow_id}/edit`)
                                                }
                                                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-medium text-white transition hover:bg-zinc-700"
                                            >
                                                <Pencil className="h-3.5 w-3.5" />
                                                Edit Canvas
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleToggleActive(wf)}
                                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                                                    wf.status === "active"
                                                        ? "border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                                                        : "border-green-500/30 text-green-400 hover:bg-green-500/10"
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
                                                    className="cursor-pointer rounded-lg border border-red-500/30 p-2 text-red-400 transition hover:bg-red-500/10"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* Create Workflow Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
                    <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                        <h3 className="text-lg font-semibold text-white">
                            Create New Workflow
                        </h3>
                        <p className="mt-1 text-sm text-zinc-400">
                            Give your automation a name, then design it in the visual editor.
                        </p>

                        <form onSubmit={handleCreateWorkflow} className="mt-5 space-y-4">
                            <div>
                                <label className="block text-sm text-zinc-300">
                                    Workflow Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={150}
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="e.g., Customer Onboarding Flow"
                                    className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm text-zinc-300">
                                    Description (optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={newDescription}
                                    onChange={(e) => setNewDescription(e.target.value)}
                                    placeholder="What does this workflow automate?"
                                    className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={creating}
                                    className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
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