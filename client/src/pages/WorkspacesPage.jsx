import { useEffect, useState } from "react";
import {
    AlertCircle,
    Building2,
    CheckCircle2,
    Crown,
    FolderKanban,
    Plus,
    Shield,
    Trash2,
    UserPlus,
    Users
} from "lucide-react";
import {
    addWorkspaceMember,
    createWorkspace,
    getWorkspaceMembers,
    getWorkspaces,
    removeWorkspaceMember,
    updateWorkspaceMemberRole
} from "../services/api";

const ROLE_STYLES = {
    owner: {
        badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
        dot: "bg-amber-500"
    },
    admin: {
        badge: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
        dot: "bg-blue-500"
    },
    member: {
        badge: "border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
        dot: "bg-zinc-400"
    }
};

function getInitials(name = "", email = "") {
    const source = name.trim() || email.trim() || "U";
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
}

function RoleBadge({ role }) {
    const style = ROLE_STYLES[role] || ROLE_STYLES.member;
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${style.badge}`}
        >
            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
            {role}
        </span>
    );
}

function WorkspacesPage() {
    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(null);
    const [members, setMembers] = useState([]);

    const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);
    const [loadingMembers, setLoadingMembers] = useState(false);

    const [newWorkspaceName, setNewWorkspaceName] = useState("");
    const [creating, setCreating] = useState(false);
    const [inviteEmail, setInviteEmail] = useState("");
    const [inviteRole, setInviteRole] = useState("member");
    const [inviting, setInviting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const selectedWorkspace = workspaces.find(
        (ws) => String(ws.workspace_id) === String(selectedWorkspaceId)
    );

    const currentRole = selectedWorkspace?.role;
    const canAddMembers = currentRole === "owner" || currentRole === "admin";
    const canChangeRoles = currentRole === "owner";

    const totalMembersAcrossAll = workspaces.reduce(
        (sum, ws) => sum + Number(ws.member_count || 0),
        0
    );
    const ownedCount = workspaces.filter((ws) => ws.role === "owner").length;

    async function loadWorkspaces(preferredId = null, { clearError = true } = {}) {
        setLoadingWorkspaces(true);
        if (clearError) setError("");
        try {
            const data = await getWorkspaces();
            setWorkspaces(data.workspaces);

            if (preferredId) {
                setSelectedWorkspaceId(preferredId);
            } else if (data.workspaces.length > 0 && !selectedWorkspaceId) {
                setSelectedWorkspaceId(data.workspaces[0].workspace_id);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingWorkspaces(false);
        }
    }

    async function loadMembers(workspaceId, { clearError = true } = {}) {
        if (!workspaceId) {
            setMembers([]);
            return;
        }

        setLoadingMembers(true);
        if (clearError) setError("");
        try {
            const data = await getWorkspaceMembers(workspaceId);
            setMembers(data.members);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingMembers(false);
        }
    }

    useEffect(() => {
        loadWorkspaces();
    }, []);

    useEffect(() => {
        loadMembers(selectedWorkspaceId);
    }, [selectedWorkspaceId]);

    async function handleCreateWorkspace(e) {
        e.preventDefault();
        setCreating(true);
        setError("");
        setSuccess("");

        try {
            const data = await createWorkspace(newWorkspaceName);
            setNewWorkspaceName("");
            setSuccess(`Workspace "${data.workspace.workspace_name}" created.`);
            await loadWorkspaces(data.workspace.workspace_id, { clearError: false });
        } catch (err) {
            setError(err.message);
        } finally {
            setCreating(false);
        }
    }

    async function handleAddMember(e) {
        e.preventDefault();
        if (!selectedWorkspaceId) return;

        setInviting(true);
        setError("");
        setSuccess("");

        try {
            const data = await addWorkspaceMember(selectedWorkspaceId, {
                email: inviteEmail,
                role: inviteRole
            });
            setInviteEmail("");
            setInviteRole("member");
            setSuccess(`Added ${data.member.name} as ${data.member.role}.`);
            await loadMembers(selectedWorkspaceId, { clearError: false });
            await loadWorkspaces(selectedWorkspaceId, { clearError: false });
        } catch (err) {
            setError(err.message);
        } finally {
            setInviting(false);
        }
    }

    async function handleRoleChange(userId, newRole) {
        setError("");
        setSuccess("");

        try {
            await updateWorkspaceMemberRole(selectedWorkspaceId, userId, newRole);
            setSuccess("Member role updated.");
            await loadMembers(selectedWorkspaceId, { clearError: false });
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleRemoveMember(userId) {
        setError("");
        setSuccess("");

        try {
            await removeWorkspaceMember(selectedWorkspaceId, userId);
            setSuccess("Member removed from workspace.");
            await loadMembers(selectedWorkspaceId, { clearError: false });
            await loadWorkspaces(selectedWorkspaceId, { clearError: false });
        } catch (err) {
            setError(err.message);
        }
    }

    function canRemoveTarget(targetRole) {
        if (targetRole === "owner") return false;
        if (currentRole === "owner") return true;
        if (currentRole === "admin" && targetRole === "member") return true;
        return false;
    }

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            {/* Header */}
            <header className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end dark:border-zinc-800">
                <div>
                    <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                        Platform / Workspaces
                    </p>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                        Workspaces
                    </h1>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                        Isolate workflows, encrypted credentials, and team permissions by workspace.
                    </p>
                </div>

                {/* Inline Quick-Create Form */}
                <form
                    onSubmit={handleCreateWorkspace}
                    className="flex w-full items-center gap-2 sm:w-auto"
                >
                    <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={150}
                        value={newWorkspaceName}
                        onChange={(e) => setNewWorkspaceName(e.target.value)}
                        placeholder="New workspace name..."
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder-zinc-400 transition focus:border-blue-500 focus:outline-none sm:w-56 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-blue-500"
                    />
                    <button
                        type="submit"
                        disabled={creating}
                        className="orq-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" />
                        {creating ? "Creating..." : "Create"}
                    </button>
                </form>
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

            {/* Summary Strip */}
            <section className="grid gap-4 sm:grid-cols-3">
                <div
                    style={{ "--stagger-i": 0 }}
                    className="orq-stagger orq-card-lift rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            Total Workspaces
                        </span>
                        <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                        {workspaces.length}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {ownedCount} owned by you
                    </p>
                </div>

                <div
                    style={{ "--stagger-i": 1 }}
                    className="orq-stagger orq-card-lift rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            Team Seats
                        </span>
                        <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                        {totalMembersAcrossAll}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Across all accessible workspaces
                    </p>
                </div>

                <div
                    style={{ "--stagger-i": 2 }}
                    className="orq-stagger orq-card-lift rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            Selected Access
                        </span>
                        <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                        <p className="truncate text-lg font-semibold capitalize text-zinc-950 dark:text-white">
                            {currentRole || "—"}
                        </p>
                        {currentRole && <RoleBadge role={currentRole} />}
                    </div>
                    <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {selectedWorkspace ? selectedWorkspace.workspace_name : "No workspace selected"}
                    </p>
                </div>
            </section>

            {/* Split Workspace Directory + Members Panel */}
            <div className="grid gap-6 lg:grid-cols-12">
                {/* Left: Workspace Directory */}
                <section className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div className="flex items-center justify-between border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                            Your Workspaces
                        </h2>
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                            {workspaces.length}
                        </span>
                    </div>

                    {loadingWorkspaces ? (
                        <div className="mt-4 space-y-2.5">
                            {[1, 2].map((n) => (
                                <div
                                    key={n}
                                    className="orq-shimmer h-16 rounded-lg border border-zinc-200 dark:border-zinc-800"
                                />
                            ))}
                        </div>
                    ) : workspaces.length === 0 ? (
                        <div className="mt-6 rounded-lg border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-800">
                            <FolderKanban className="mx-auto h-7 w-7 text-zinc-400 dark:text-zinc-600" />
                            <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                No workspaces yet
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Create your first workspace using the field above.
                            </p>
                        </div>
                    ) : (
                        <div className="mt-4 space-y-2.5">
                            {workspaces.map((ws, idx) => {
                                const isSelected =
                                    String(ws.workspace_id) === String(selectedWorkspaceId);

                                return (
                                    <button
                                        key={ws.workspace_id}
                                        type="button"
                                        style={{ "--stagger-i": idx }}
                                        onClick={() => setSelectedWorkspaceId(ws.workspace_id)}
                                        className={`orq-stagger orq-card-lift orq-press w-full cursor-pointer rounded-xl border p-3.5 text-left ${
                                            isSelected
                                                ? "border-blue-500/60 bg-blue-500/[0.06] ring-1 ring-blue-500/20 dark:border-blue-500/50 dark:bg-blue-500/10"
                                                : "border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <div
                                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold transition-colors ${
                                                        isSelected
                                                            ? "bg-blue-600 text-white"
                                                            : "border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                                                    }`}
                                                >
                                                    {getInitials(ws.workspace_name)}
                                                </div>
                                                <span className="truncate text-sm font-semibold text-zinc-950 dark:text-white">
                                                    {ws.workspace_name}
                                                </span>
                                            </div>
                                            <RoleBadge role={ws.role} />
                                        </div>

                                        <div className="mt-2.5 flex items-center justify-between pl-10 text-xs text-zinc-500 dark:text-zinc-400">
                                            <span className="inline-flex items-center gap-1 tabular-nums">
                                                <Users className="h-3.5 w-3.5" />
                                                {ws.member_count}{" "}
                                                {Number(ws.member_count) === 1 ? "member" : "members"}
                                            </span>
                                            <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                                                ID #{ws.workspace_id}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Right: Selected Workspace Members */}
                <section className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div key={selectedWorkspaceId || "none"} className="orq-modal-in">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                            <div>
                                <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                    {selectedWorkspace
                                        ? `${selectedWorkspace.workspace_name} — Members`
                                        : "Workspace Members"}
                                </h2>
                                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                    Control who can edit workflows, manage credentials, and view audit logs.
                                </p>
                            </div>
                            {currentRole && <RoleBadge role={currentRole} />}
                        </div>

                        {!selectedWorkspace ? (
                            <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">
                                Select a workspace on the left to manage its members.
                            </p>
                        ) : (
                            <>
                                {/* Add Member Bar (owner & admin only) */}
                                {canAddMembers && (
                                    <form
                                        onSubmit={handleAddMember}
                                        className="mt-4 flex flex-col gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 sm:flex-row dark:border-zinc-800 dark:bg-zinc-950/70"
                                    >
                                        <input
                                            type="email"
                                            required
                                            value={inviteEmail}
                                            onChange={(e) => setInviteEmail(e.target.value)}
                                            placeholder="Add registered user by email..."
                                            className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 placeholder-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
                                        />
                                        <select
                                            value={inviteRole}
                                            onChange={(e) => setInviteRole(e.target.value)}
                                            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-500"
                                        >
                                            <option value="member">Member</option>
                                            <option value="admin">Admin</option>
                                        </select>
                                        <button
                                            type="submit"
                                            disabled={inviting}
                                            className="orq-press inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                                        >
                                            <UserPlus className="h-4 w-4" />
                                            {inviting ? "Adding..." : "Add"}
                                        </button>
                                    </form>
                                )}

                                {/* Members List */}
                                {loadingMembers ? (
                                    <div className="mt-4 space-y-2.5">
                                        {[1, 2].map((n) => (
                                            <div
                                                key={n}
                                                className="orq-shimmer h-14 rounded-lg border border-zinc-200 dark:border-zinc-800"
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="mt-4 divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                                        {members.map((member, idx) => (
                                            <div
                                                key={member.membership_id}
                                                style={{ "--stagger-i": idx }}
                                                className="orq-stagger flex flex-col justify-between gap-3 bg-white px-4 py-3.5 first:rounded-t-xl last:rounded-b-xl sm:flex-row sm:items-center dark:bg-zinc-950/50"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                                                        {getInitials(member.name, member.email)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="truncate text-sm font-medium text-zinc-950 dark:text-white">
                                                                {member.name}
                                                            </p>
                                                            {member.role === "owner" && (
                                                                <Crown className="h-3.5 w-3.5 text-amber-500" />
                                                            )}
                                                        </div>
                                                        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                                            {member.email}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2.5">
                                                    {canChangeRoles && member.role !== "owner" ? (
                                                        <select
                                                            value={member.role}
                                                            onChange={(e) =>
                                                                handleRoleChange(
                                                                    member.user_id,
                                                                    e.target.value
                                                                )
                                                            }
                                                            className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                                        >
                                                            <option value="member">Member</option>
                                                            <option value="admin">Admin</option>
                                                        </select>
                                                    ) : (
                                                        <RoleBadge role={member.role} />
                                                    )}

                                                    {canRemoveTarget(member.role) && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleRemoveMember(member.user_id)
                                                            }
                                                            title="Remove member"
                                                            className="orq-press inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                            Remove
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    {/* RBAC Permissions Legend */}
                    <div className="mt-6 grid gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs sm:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                        <div>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">Owner</span>
                            <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                                Full access, role changes, integrations & audit logs.
                            </p>
                        </div>
                        <div>
                            <span className="font-semibold text-blue-700 dark:text-blue-400">Admin</span>
                            <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                                Invite members, manage integrations & view audit logs.
                            </p>
                        </div>
                        <div>
                            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Member</span>
                            <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                                Build, run, and inspect workspace workflows.
                            </p>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}

export default WorkspacesPage;
