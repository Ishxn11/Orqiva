import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertCircle,
    AlertTriangle,
    Building2,
    CheckCircle2,
    KeyRound,
    LogOut,
    RefreshCw,
    Save,
    Shield,
    Trash2,
    User,
    UserX,
    X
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
    "mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 transition focus:border-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-zinc-500";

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

function getAuditBadgeClass(action = "") {
    const lower = action.toLowerCase();
    if (lower.includes("delete") || lower.includes("fail") || lower.includes("revok")) {
        return "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400";
    }
    if (lower.includes("create") || lower.includes("test") || lower.includes("success")) {
        return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    }
    if (lower.includes("update") || lower.includes("rotate") || lower.includes("password")) {
        return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
    }
    return "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400";
}

function SettingsPage({ user, onUserUpdated }) {
    const [name, setName] = useState(user?.name || "");
    const [savingProfile, setSavingProfile] = useState(false);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);
    const [revokingSessions, setRevokingSessions] = useState(false);

    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [deleteConfirmText, setDeleteConfirmText] = useState("");
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [deleteModalError, setDeleteModalError] = useState("");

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

    async function handleDeleteAccount(e) {
        e.preventDefault();
        setDeleteModalError("");

        if (deleteConfirmText.trim() !== "DELETE") {
            setDeleteModalError('Please type "DELETE" to confirm.');
            return;
        }

        setDeletingAccount(true);
        try {
            const token = localStorage.getItem("orqiva_token");
            const res = await fetch(`${API_BASE_URL}/auth/account`, {
                method: "DELETE",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ password: deletePassword })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || "Failed to delete account.");
            }

            localStorage.removeItem("orqiva_token");
            window.dispatchEvent(new Event("orqiva:unauthorized"));
        } catch (err) {
            setDeleteModalError(err.message);
        } finally {
            setDeletingAccount(false);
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
        <div className="mx-auto max-w-6xl space-y-6">
            {/* Header */}
            <header className="border-b border-zinc-200 pb-6 dark:border-zinc-800">
                <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                    System / Settings
                </p>
                <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                    Settings
                </h1>
                <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                    Manage your profile, password security, active sessions, workspace config, and audit history.
                </p>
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

            <div className="grid gap-6 lg:grid-cols-12">
                {/* Left Column: Account & Security */}
                <div className="space-y-6 lg:col-span-6">
                    {/* 1. Profile Settings */}
                    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <div className="flex items-center gap-2.5 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                <User className="h-4 w-4" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                    Profile
                                </h2>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Your display name and account email.
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handleProfileSubmit} className="mt-4 space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                    Full Name
                                </label>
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
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                    Email Address
                                </label>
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
                                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                            >
                                <Save className="h-4 w-4" />
                                {savingProfile ? "Saving..." : "Save Profile"}
                            </button>
                        </form>
                    </section>

                    {/* 2. Change Password */}
                    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <div className="flex items-center gap-2.5 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                <KeyRound className="h-4 w-4" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                    Change Password
                                </h2>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Updating your password automatically revokes other active sessions.
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                    Current Password
                                </label>
                                <div className="mt-1.5">
                                    <PasswordInput
                                        required
                                        autoComplete="current-password"
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
                                        />
                                    </div>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={savingPassword}
                                className="cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800"
                            >
                                {savingPassword ? "Updating..." : "Update Password"}
                            </button>
                        </form>
                    </section>

                    {/* 3. Active Sessions */}
                    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div className="flex items-start gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                    <LogOut className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                        Active Sessions
                                    </h2>
                                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                        Revoke every refresh token and sign out across all browsers.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                disabled={revokingSessions}
                                onClick={handleLogoutAllDevices}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                            >
                                <LogOut className="h-3.5 w-3.5" />
                                {revokingSessions ? "Revoking..." : "Log Out All Devices"}
                            </button>
                        </div>
                    </section>

                    {/* 4. Delete Account (Permanent Danger Zone) */}
                    <section className="rounded-xl border border-red-500/30 bg-red-500/[0.04] p-5">
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div className="flex items-start gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400">
                                    <UserX className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-red-600 dark:text-red-400">
                                        Delete Account
                                    </h2>
                                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                                        Permanently delete your profile, owned workspaces, workflows, execution logs, and credentials.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setDeletePassword("");
                                    setDeleteConfirmText("");
                                    setDeleteModalError("");
                                    setDeleteModalOpen(true);
                                }}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-500/20 dark:text-red-400"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Profile
                            </button>
                        </div>
                    </section>
                </div>

                {/* Right Column: Workspace Settings & Security Audit Log */}
                <div className="space-y-6 lg:col-span-6">
                    {/* 5. Workspace Settings */}
                    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <div className="flex items-center gap-2.5 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                                <Building2 className="h-4 w-4" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                    Workspace Settings
                                </h2>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Rename or delete workspaces you manage.
                                </p>
                            </div>
                        </div>

                        {workspaces.length === 0 ? (
                            <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
                                You don't belong to any workspaces yet.
                            </p>
                        ) : (
                            <div className="mt-4 space-y-5">
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
                                        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
                                            className="cursor-pointer rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                                        >
                                            {savingWorkspace ? "Saving..." : "Rename Workspace"}
                                        </button>
                                    )}
                                </form>

                                {canDelete && (
                                    <div className="rounded-xl border border-red-500/30 bg-red-500/[0.05] p-4">
                                        <div className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400">
                                            <AlertTriangle className="h-4 w-4" />
                                            Danger Zone
                                        </div>
                                        <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                                            Deleting this workspace permanently removes all workflows, execution logs, and encrypted integrations inside it.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={handleDeleteWorkspace}
                                            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-500/20 dark:text-red-400"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Delete Workspace
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </section>

                    {/* 6. Security Audit Log (Owners & Admins only) */}
                    {canRename && selectedWorkspaceId && (
                        <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                            <div className="flex items-center justify-between gap-3 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                                <div className="flex items-center gap-2.5">
                                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                        <Shield className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                            Security Audit Log
                                        </h2>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                            Latest 30 security & integration events.
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={loadAuditLogs}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Refresh
                                </button>
                            </div>

                            {loadingAudit ? (
                                <div className="mt-4 space-y-2">
                                    {[1, 2, 3].map((n) => (
                                        <div
                                            key={n}
                                            className="h-14 animate-pulse rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
                                        />
                                    ))}
                                </div>
                            ) : auditLogs.length === 0 ? (
                                <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
                                    No security events recorded for this workspace yet. Connect or test an integration to see entries appear here.
                                </p>
                            ) : (
                                <div className="mt-4 max-h-[380px] space-y-2 overflow-y-auto pr-1">
                                    {auditLogs.map((entry) => (
                                        <div
                                            key={entry.audit_id}
                                            className="flex flex-col justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-950/60"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span
                                                        className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${getAuditBadgeClass(
                                                            entry.action
                                                        )}`}
                                                    >
                                                        {entry.action}
                                                    </span>
                                                    <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                                                        {entry.actor_name || entry.actor_email || "System"}
                                                    </span>
                                                    {entry.metadata?.provider && (
                                                        <span className="font-mono text-[11px] uppercase text-zinc-500">
                                                            · {entry.metadata.provider}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-1 font-mono text-[11px] text-zinc-500">
                                                    {entry.resource_type} #{entry.resource_id || "—"}
                                                    {entry.ip_address ? ` · IP ${entry.ip_address}` : ""}
                                                </p>
                                            </div>

                                            <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-500">
                                                {formatAuditTime(entry.created_at)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            </div>

            {/* Legal Footer */}
            <footer className="flex items-center gap-3 border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <Link
                    to="/terms"
                    className="font-semibold text-zinc-700 transition hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400"
                >
                    Terms of Service
                </Link>
                <span>·</span>
                <Link
                    to="/privacy"
                    className="font-semibold text-zinc-700 transition hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400"
                >
                    Privacy Policy
                </Link>
            </footer>

            {/* Delete Account Confirmation Modal */}
            {deleteModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
                    onClick={() => setDeleteModalOpen(false)}
                >
                    <div
                        className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400">
                                <AlertTriangle className="h-5 w-5" />
                            </div>
                            <button
                                type="button"
                                onClick={() => setDeleteModalOpen(false)}
                                aria-label="Close modal"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">
                            Permanently delete your account?
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                            This action cannot be undone. All workspaces you own, along with their workflows, execution logs, and encrypted integrations, will be permanently erased.
                        </p>

                        {deleteModalError && (
                            <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                                {deleteModalError}
                            </div>
                        )}

                        <form onSubmit={handleDeleteAccount} className="mt-4 space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                    Current Password
                                </label>
                                <div className="mt-1.5">
                                    <PasswordInput
                                        required
                                        autoComplete="current-password"
                                        value={deletePassword}
                                        onChange={(e) => setDeletePassword(e.target.value)}
                                        placeholder="Enter your password"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                    Type <span className="font-mono font-semibold text-red-600 dark:text-red-400">DELETE</span> to confirm
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={deleteConfirmText}
                                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                                    placeholder="DELETE"
                                    className={INPUT_CLASS}
                                />
                            </div>

                            <div className="flex justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setDeleteModalOpen(false)}
                                    className="cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={deletingAccount || deleteConfirmText.trim() !== "DELETE"}
                                    className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {deletingAccount ? "Deleting..." : "Permanently Delete"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default SettingsPage;
