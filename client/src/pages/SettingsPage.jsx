import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, KeyRound, Save, Trash2, User } from "lucide-react";
import {
    changePassword,
    deleteWorkspace,
    getWorkspaces,
    renameWorkspace,
    updateProfile
} from "../services/api";

const INPUT_CLASS =
    "mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none";

function SettingsPage({ user, onUserUpdated }) {
    const [name, setName] = useState(user?.name || "");
    const [savingProfile, setSavingProfile] = useState(false);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);

    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
    const [workspaceNameInput, setWorkspaceNameInput] = useState("");
    const [savingWorkspace, setSavingWorkspace] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadWorkspaces = useCallback(async () => {
        try {
            const data = await getWorkspaces();
            setWorkspaces(data.workspaces);
            if (data.workspaces.length > 0) {
                const first = data.workspaces[0];
                setSelectedWorkspaceId(String(first.workspace_id));
                setWorkspaceNameInput(first.workspace_name);
            } else {
                setSelectedWorkspaceId("");
                setWorkspaceNameInput("");
            }
        } catch (err) {
            setError(err.message);
        }
    }, []);

    useEffect(() => {
        loadWorkspaces();
    }, [loadWorkspaces]);

    const selectedWorkspace = workspaces.find(
        (ws) => String(ws.workspace_id) === String(selectedWorkspaceId)
    );

    const canRename =
        selectedWorkspace?.role === "owner" || selectedWorkspace?.role === "admin";
    const canDelete = selectedWorkspace?.role === "owner";

    async function handleProfileSubmit(e) {
        e.preventDefault();
        setError("");
        setSuccess("");
        setSavingProfile(true);

        try {
            const data = await updateProfile({ name });
            onUserUpdated(data.user);
            setSuccess("Profile updated.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingProfile(false);
        }
    }

    async function handlePasswordSubmit(e) {
        e.preventDefault();
        setError("");
        setSuccess("");

        if (newPassword !== confirmPassword) {
            setError("New passwords do not match.");
            return;
        }

        setSavingPassword(true);
        try {
            await changePassword({ currentPassword, newPassword });
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setSuccess("Password changed successfully.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingPassword(false);
        }
    }

    async function handleRenameWorkspace(e) {
        e.preventDefault();
        if (!selectedWorkspaceId) return;

        setError("");
        setSuccess("");
        setSavingWorkspace(true);

        try {
            await renameWorkspace(selectedWorkspaceId, workspaceNameInput);
            setSuccess("Workspace renamed.");
            await loadWorkspaces();
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingWorkspace(false);
        }
    }

    async function handleDeleteWorkspace() {
        if (!selectedWorkspace) return;
        const confirmed = window.confirm(
            `Permanently delete "${selectedWorkspace.workspace_name}" and all of its workflows, runs, logs, and integrations?`
        );
        if (!confirmed) return;

        setError("");
        setSuccess("");

        try {
            await deleteWorkspace(selectedWorkspace.workspace_id);
            setSuccess(`Workspace "${selectedWorkspace.workspace_name}" deleted.`);
            await loadWorkspaces();
        } catch (err) {
            setError(err.message);
        }
    }

    return (
        <div className="max-w-3xl">
            <header className="mb-8">
                <p className="text-sm text-zinc-500">ACCOUNT / SETTINGS</p>
                <h2 className="mt-2 text-3xl font-bold">Settings</h2>
                <p className="mt-2 text-zinc-400">
                    Manage your profile, password security, and workspace configuration.
                </p>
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

            <div className="space-y-6">
                {/* 1. Profile Settings */}
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <div className="flex items-center gap-2.5">
                        <User className="h-4 w-4 text-blue-400" />
                        <h3 className="text-base font-semibold">Profile</h3>
                    </div>

                    <form onSubmit={handleProfileSubmit} className="mt-4 space-y-4">
                        <div>
                            <label className="block text-xs text-zinc-400">Full Name</label>
                            <input
                                type="text"
                                required
                                minLength={2}
                                maxLength={100}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className={INPUT_CLASS}
                            />
                        </div>

                        <div>
                            <label className="block text-xs text-zinc-400">Email Address</label>
                            <input
                                type="email"
                                disabled
                                value={user?.email || ""}
                                className={`${INPUT_CLASS} cursor-not-allowed opacity-60`}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={savingProfile}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                        >
                            <Save className="h-4 w-4" />
                            {savingProfile ? "Saving..." : "Save Profile"}
                        </button>
                    </form>
                </section>

                {/* 2. Security / Change Password */}
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <div className="flex items-center gap-2.5">
                        <KeyRound className="h-4 w-4 text-amber-400" />
                        <h3 className="text-base font-semibold">Change Password</h3>
                    </div>

                    <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
                        <div>
                            <label className="block text-xs text-zinc-400">
                                Current Password
                            </label>
                            <input
                                type="password"
                                required
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                className={INPUT_CLASS}
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="block text-xs text-zinc-400">
                                    New Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className={INPUT_CLASS}
                                />
                            </div>

                            <div>
                                <label className="block text-xs text-zinc-400">
                                    Confirm New Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className={INPUT_CLASS}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={savingPassword}
                            className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            {savingPassword ? "Updating..." : "Update Password"}
                        </button>
                    </form>
                </section>

                {/* 3. Workspace Settings */}
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <h3 className="text-base font-semibold">Workspace Settings</h3>

                    {workspaces.length === 0 ? (
                        <p className="mt-3 text-sm text-zinc-500">
                            You don't belong to any workspaces yet.
                        </p>
                    ) : (
                        <div className="mt-4 space-y-5">
                            <div>
                                <label className="block text-xs text-zinc-400">
                                    Select Workspace
                                </label>
                                <select
                                    value={selectedWorkspaceId}
                                    onChange={(e) => {
                                        const nextId = e.target.value;
                                        setSelectedWorkspaceId(nextId);
                                        const found = workspaces.find(
                                            (ws) => String(ws.workspace_id) === String(nextId)
                                        );
                                        setWorkspaceNameInput(found?.workspace_name || "");
                                    }}
                                    className={INPUT_CLASS}
                                >
                                    {workspaces.map((ws) => (
                                        <option key={ws.workspace_id} value={ws.workspace_id}>
                                            {ws.workspace_name} ({ws.role})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <form onSubmit={handleRenameWorkspace} className="space-y-3">
                                <div>
                                    <label className="block text-xs text-zinc-400">
                                        Workspace Name
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        minLength={2}
                                        maxLength={150}
                                        disabled={!canRename}
                                        value={workspaceNameInput}
                                        onChange={(e) => setWorkspaceNameInput(e.target.value)}
                                        className={`${INPUT_CLASS} ${
                                            !canRename ? "cursor-not-allowed opacity-60" : ""
                                        }`}
                                    />
                                </div>

                                {canRename && (
                                    <button
                                        type="submit"
                                        disabled={savingWorkspace}
                                        className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                                    >
                                        {savingWorkspace ? "Saving..." : "Rename Workspace"}
                                    </button>
                                )}
                            </form>

                            {canDelete && (
                                <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-red-400">
                                        <AlertTriangle className="h-4 w-4" />
                                        Danger Zone
                                    </div>
                                    <p className="mt-1 text-xs text-zinc-400">
                                        Deleting this workspace permanently removes all workflows, execution logs, and integrations inside it.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleDeleteWorkspace}
                                        className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Delete Workspace
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

export default SettingsPage;