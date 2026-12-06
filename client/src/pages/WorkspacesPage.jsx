import { useEffect, useState } from "react";
import {
    addWorkspaceMember,
    createWorkspace,
    getWorkspaceMembers,
    getWorkspaces,
    removeWorkspaceMember,
    updateWorkspaceMemberRole
} from "../services/api";

function WorkspacesPage() {
    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(null);
    const [members, setMembers] = useState([]);

    const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);
    const [loadingMembers, setLoadingMembers] = useState(false);

    const [newWorkspaceName, setNewWorkspaceName] = useState("");
    const [inviteEmail, setInviteEmail] = useState("");
    const [inviteRole, setInviteRole] = useState("member");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const selectedWorkspace = workspaces.find(
        (ws) => String(ws.workspace_id) === String(selectedWorkspaceId)
    );

    const currentRole = selectedWorkspace?.role;
    const canAddMembers = currentRole === "owner" || currentRole === "admin";
    const canChangeRoles = currentRole === "owner";

    async function loadWorkspaces(preferredId = null) {
        setLoadingWorkspaces(true);
        setError("");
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

    async function loadMembers(workspaceId) {
        if (!workspaceId) {
            setMembers([]);
            return;
        }

        setLoadingMembers(true);
        setError("");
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
        setError("");
        setSuccess("");

        try {
            const data = await createWorkspace(newWorkspaceName);
            setNewWorkspaceName("");
            setSuccess(`Workspace "${data.workspace.workspace_name}" created.`);
            await loadWorkspaces(data.workspace.workspace_id);
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleAddMember(e) {
        e.preventDefault();
        if (!selectedWorkspaceId) return;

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
            await loadMembers(selectedWorkspaceId);
            await loadWorkspaces(selectedWorkspaceId);
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleRoleChange(userId, newRole) {
        setError("");
        setSuccess("");

        try {
            await updateWorkspaceMemberRole(selectedWorkspaceId, userId, newRole);
            setSuccess("Member role updated.");
            await loadMembers(selectedWorkspaceId);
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
            await loadMembers(selectedWorkspaceId);
            await loadWorkspaces(selectedWorkspaceId);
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
        <div>
            <header className="mb-8">
                <p className="text-sm text-zinc-500">
                    WORKSPACE / MANAGEMENT
                </p>
                <h2 className="mt-2 text-3xl font-bold">
                    Workspaces
                </h2>
                <p className="mt-2 text-zinc-400">
                    Create workspaces and manage team members and roles.
                </p>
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

            {/* Create Workspace Form */}
            <section className="mb-8 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                <h3 className="text-base font-semibold">
                    Create New Workspace
                </h3>
                <form
                    onSubmit={handleCreateWorkspace}
                    className="mt-4 flex flex-col gap-3 sm:flex-row"
                >
                    <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={150}
                        value={newWorkspaceName}
                        onChange={(e) => setNewWorkspaceName(e.target.value)}
                        placeholder="e.g., Marketing Automation"
                        className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                    />
                    <button
                        type="submit"
                        className="cursor-pointer rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                    >
                        Create Workspace
                    </button>
                </form>
            </section>

            {/* Workspaces List & Members Panel */}
            <div className="grid gap-6 lg:grid-cols-12">
                {/* Left: Workspaces List */}
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 lg:col-span-5">
                    <h3 className="text-base font-semibold">
                        Your Workspaces
                    </h3>

                    {loadingWorkspaces ? (
                        <p className="mt-4 text-sm text-zinc-400">
                            Loading workspaces...
                        </p>
                    ) : workspaces.length === 0 ? (
                        <p className="mt-4 text-sm text-zinc-500">
                            No workspaces yet. Create your first one above.
                        </p>
                    ) : (
                        <div className="mt-4 space-y-3">
                            {workspaces.map((ws) => {
                                const isSelected =
                                    String(ws.workspace_id) === String(selectedWorkspaceId);

                                return (
                                    <button
                                        key={ws.workspace_id}
                                        type="button"
                                        onClick={() => setSelectedWorkspaceId(ws.workspace_id)}
                                        className={`w-full cursor-pointer rounded-xl border p-4 text-left transition ${
                                            isSelected
                                                ? "border-blue-500 bg-blue-500/10"
                                                : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium text-white">
                                                {ws.workspace_name}
                                            </span>
                                            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs capitalize text-blue-400">
                                                {ws.role}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-xs text-zinc-500">
                                            {ws.member_count}{" "}
                                            {ws.member_count === 1 ? "member" : "members"}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Right: Selected Workspace Members */}
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 lg:col-span-7">
                    <div className="flex items-center justify-between">
                        <h3 className="text-base font-semibold">
                            {selectedWorkspace
                                ? `${selectedWorkspace.workspace_name} — Members`
                                : "Workspace Members"}
                        </h3>
                        {currentRole && (
                            <span className="text-xs text-zinc-400">
                                Your role:{" "}
                                <span className="font-semibold capitalize text-blue-400">
                                    {currentRole}
                                </span>
                            </span>
                        )}
                    </div>

                    {!selectedWorkspace ? (
                        <p className="mt-4 text-sm text-zinc-500">
                            Select a workspace to view its members.
                        </p>
                    ) : (
                        <>
                            {/* Add Member Form (owner & admin only) */}
                            {canAddMembers && (
                                <form
                                    onSubmit={handleAddMember}
                                    className="mt-5 flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:flex-row"
                                >
                                    <input
                                        type="email"
                                        required
                                        value={inviteEmail}
                                        onChange={(e) => setInviteEmail(e.target.value)}
                                        placeholder="Registered user email"
                                        className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                                    />
                                    <select
                                        value={inviteRole}
                                        onChange={(e) => setInviteRole(e.target.value)}
                                        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                                    >
                                        <option value="member">Member</option>
                                        <option value="admin">Admin</option>
                                    </select>
                                    <button
                                        type="submit"
                                        className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
                                    >
                                        Add
                                    </button>
                                </form>
                            )}

                            {/* Members List */}
                            {loadingMembers ? (
                                <p className="mt-5 text-sm text-zinc-400">
                                    Loading members...
                                </p>
                            ) : (
                                <div className="mt-5 space-y-3">
                                    {members.map((member) => (
                                        <div
                                            key={member.membership_id}
                                            className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:flex-row sm:items-center"
                                        >
                                            <div>
                                                <p className="text-sm font-medium text-white">
                                                    {member.name}
                                                </p>
                                                <p className="text-xs text-zinc-500">
                                                    {member.email}
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-3">
                                                {canChangeRoles && member.role !== "owner" ? (
                                                    <select
                                                        value={member.role}
                                                        onChange={(e) =>
                                                            handleRoleChange(
                                                                member.user_id,
                                                                e.target.value
                                                            )
                                                        }
                                                        className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                                                    >
                                                        <option value="member">Member</option>
                                                        <option value="admin">Admin</option>
                                                    </select>
                                                ) : (
                                                    <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-xs capitalize text-zinc-300">
                                                        {member.role}
                                                    </span>
                                                )}

                                                {canRemoveTarget(member.role) && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleRemoveMember(member.user_id)
                                                        }
                                                        className="cursor-pointer rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-400 transition hover:bg-red-500/10"
                                                    >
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
                </section>
            </div>
        </div>
    );
}

export default WorkspacesPage;