import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertTriangle,
    KeyRound,
    LogOut,
    RefreshCw,
    Save,
    Shield,
    Trash2,
    User
} from "lucide-react";
import {
    changePassword,
    deleteWorkspace,
    getWorkspaces,
    renameWorkspace,
    updateProfile
} from "../services/api";
import PasswordInput from "../components/PasswordInput";

const RAW_API_URL = (
    import.meta.env.VITE_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "");
const API_BASE_URL = RAW_API_URL.endsWith("/api")
    ? RAW_API_URL
    : `${RAW_API_URL}/api`;

const INPUT_CLASS =
    "mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none";

const PASSWORD_INPUT_CLASS =
    "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none";

function formatAuditTime(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function SettingsPage({ user, onUserUpdated }) {
    const [name, setName] = useState(user?.name || "");
    const [savingProfile, setSavingProfile] = useState(false);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);
    const [revokingSessions, setRevokingSessions] = useState(false);

    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
    const [workspaceNameInput, setWorkspaceNameInput] = useState("");
    const [savingWorkspace, setSavingWorkspace] = useState(false);

    const [auditLogs, setAuditLogs] = useState([]);
    const [loadingAudit, setLoadingAudit] = useState(false);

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

    const loadAuditLogs = useCallback(async () => {
        if (!selectedWorkspaceId || !canRename) {
            setAuditLogs([]);
            return;
        }

        const token = localStorage.getItem("orqiva_token");
        if (!token) return;

        setLoadingAudit(true);
        try {
            const res = await fetch(
                `${API_BASE_URL}/audit-logs?workspaceId=${encodeURIComponent(
                    selectedWorkspaceId
                )}&limit=30`,
                {
                    headers: { Authorization: `Bearer ${token}` }
                }
            );
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setAuditLogs(data.logs || []);
            }
        } catch {
            setAuditLogs([]);
        } finally {
            setLoadingAudit(false);
        }
    }, [selectedWorkspaceId, canRename]);

    useEffect(() => {
        loadAuditLogs();
    }, [loadAuditLogs]);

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
            setSuccess("Password changed and other sessions revoked.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingPassword(false);
        }
    }

    async function handleLogoutAllDevices() {
        const confirmed = window.confirm(
            "Log out of all devices and revoke every active refresh session?"
        );
        if (!confirmed) return;

        setError("");
        setSuccess("");
        setRevokingSessions(true);

        try {
            const token = localStorage.getItem("orqiva_token");
            const res = await fetch(`${API_BASE_URL}/auth/logout-all`, {
                method: "POST",
                credentials: "include",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || "Failed to revoke sessions.");
            }

            localStorage.removeItem("orqiva_token");
            window.dispatchEvent(new Event("orqiva:unauthorized"));
        } catch (err) {
            setError(err.message);
        } finally {
            setRevokingSessions(false);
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
                    Manage your profile, password security, active sessions, and workspace configuration.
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
                            <div className="mt-1.5">
                                <PasswordInput
                                    required
                                    autoComplete="current-password"
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    className={PASSWORD_INPUT_CLASS}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="block text-xs text-zinc-400">
                                    New Password
                                </label>
                                <div className="mt-1.5">
                                    <PasswordInput
                                        required
                                        minLength={8}
                                        maxLength={72}
                                        autoComplete="new-password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        className={PASSWORD_INPUT_CLASS}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs text-zinc-400">
                                    Confirm New Password
                                </label>
                                <div className="mt-1.5">
                                    <PasswordInput
                                        required
                                        minLength={8}
                                        maxLength={72}
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className={PASSWORD_INPUT_CLASS}
                                    />
                                </div>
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

                {/* 3. Active Sessions & Revocation */}
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <LogOut className="h-4 w-4 text-red-400" />
                                <h3 className="text-base font-semibold">
                                    Active Sessions
                                </h3>
                            </div>
                            <p className="mt-1 text-xs text-zinc-400">
                                Immediately revoke all refresh tokens and sign out across every browser and device.
                            </p>
                        </div>

                        <button
                            type="button"
                            disabled={revokingSessions}
                            onClick={handleLogoutAllDevices}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            {revokingSessions ? "Revoking..." : "Log Out All Devices"}
                        </button>
                    </div>
                </section>

                {/* 4. Workspace Settings */}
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

                {/* 5. Security Audit Log (Owners & Admins only) */}
                {canRename && selectedWorkspaceId && (
                    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <Shield className="h-4 w-4 text-emerald-400" />
                                <h3 className="text-base font-semibold">
                                    Security Audit Log
                                </h3>
                            </div>

                            <button
                                type="button"
                                onClick={loadAuditLogs}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                            >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Refresh
                            </button>
                        </div>

                        {loadingAudit ? (
                            <p className="mt-4 text-xs text-zinc-400">
                                Loading audit events...
                            </p>
                        ) : auditLogs.length === 0 ? (
                            <p className="mt-4 text-xs text-zinc-500">
                                No security events recorded for this workspace yet. Connect or test an integration to see entries appear here.
                            </p>
                        ) : (
                            <div className="mt-4 space-y-2">
                                {auditLogs.map((entry) => (
                                    <div
                                        key={entry.audit_id}
                                        className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 sm:flex-row sm:items-center"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="rounded border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] text-blue-300">
                                                    {entry.action}
                                                </span>
                                                <span className="text-xs text-zinc-300">
                                                    {entry.actor_name || entry.actor_email || "System"}
                                                </span>
                                                {entry.metadata?.provider && (
                                                    <span className="text-[11px] uppercase text-zinc-500">
                                                        · {entry.metadata.provider}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="mt-1 text-[11px] text-zinc-500">
                                                {entry.resource_type} #{entry.resource_id || "—"}
                                                {entry.ip_address ? ` · IP ${entry.ip_address}` : ""}
                                            </p>
                                        </div>

                                        <span className="shrink-0 text-[11px] text-zinc-500">
                                            {formatAuditTime(entry.created_at)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* Legal Footer */}
                <footer className="flex items-center gap-4 pt-2 text-xs text-zinc-500">
                    <Link to="/terms" className="hover:text-zinc-300 hover:underline">
                        Terms of Service
                    </Link>
                    <span>·</span>
                    <Link to="/privacy" className="hover:text-zinc-300 hover:underline">
                        Privacy Policy
                    </Link>
                </footer>
            </div>
        </div>
    );
}

export default SettingsPage;