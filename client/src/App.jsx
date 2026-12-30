import { ForgotPasswordPage, ResetPasswordPage } from "./pages/PasswordResetPages";
import AnimatedNumber from "./components/AnimatedNumber";
import { useCallback, useEffect, useState } from "react";
import {
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigate
} from "react-router-dom";
import {
    Activity,
    ArrowRight,
    CheckCircle2,
    FolderKanban,
    LayoutDashboard,
    LogOut,
    Menu,
    PanelLeftClose,
    PanelLeftOpen,
    Plug,
    Plus,
    Settings,
    Workflow,
    X,
    XCircle
} from "lucide-react";
import { getDashboardStats } from "./services/api";
import {
    clearToken,
    getCurrentUser,
    getStoredToken
} from "./services/authService";
import OrqivaLogo from "./components/OrqivaLogo";
import ThemeToggle from "./components/ThemeToggle";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import WorkspacesPage from "./pages/WorkspacesPage";
import WorkflowsPage from "./pages/WorkflowsPage";
import WorkflowEditorPage from "./pages/WorkflowEditorPage";
import ExecutionsPage from "./pages/ExecutionsPage";
import IntegrationsPage from "./pages/IntegrationsPage";
import SettingsPage from "./pages/SettingsPage";
import { PrivacyPolicyPage, TermsOfServicePage } from "./pages/LegalPages";

const NAV_GROUPS = [
    {
        label: "Platform",
        items: [
            { label: "Dashboard", path: "/", icon: LayoutDashboard },
            { label: "Workspaces", path: "/workspaces", icon: FolderKanban },
            { label: "Workflows", path: "/workflows", icon: Workflow },
            { label: "Executions", path: "/executions", icon: Activity }
        ]
    },
    {
        label: "System",
        items: [
            { label: "Integrations", path: "/integrations", icon: Plug },
            { label: "Settings", path: "/settings", icon: Settings }
        ]
    }
];

const PAGE_TITLES = {
    "/": "Overview",
    "/workspaces": "Workspaces",
    "/workflows": "Workflows",
    "/executions": "Executions",
    "/integrations": "Integrations",
    "/settings": "Settings"
};

function getInitials(name = "", email = "") {
    const source = name.trim() || email.trim() || "U";
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
}

function LogoutConfirmModal({ open, onCancel, onConfirm }) {
    useEffect(() => {
        if (!open) return;
        function onKeyDown(e) {
            if (e.key === "Escape") onCancel();
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, onCancel]);

    if (!open) return null;

    return (
        <div
            className="orq-backdrop-in fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            onClick={onCancel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-modal-title"
        >
            <div
                className="orq-modal-in w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400">
                        <LogOut className="h-4 w-4" />
                    </div>
                    <button
                        type="button"
                        onClick={onCancel}
                        aria-label="Close dialog"
                        className="orq-press inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <h2
                    id="logout-modal-title"
                    className="mt-4 text-base font-semibold tracking-tight text-zinc-950 dark:text-white"
                >
                    Log out of Orqiva?
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Are you sure you want to sign out? You'll need to log in again to access your workspaces and workflows.
                </p>

                <div className="mt-6 flex items-center justify-end gap-2.5">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="orq-press cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="orq-press cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
                    >
                        Log out
                    </button>
                </div>
            </div>
        </div>
    );
}

function DashboardView({ user, isNewUser, stats, loading, error, onNavigate }) {
    const displayName = user?.name?.trim() || user?.email?.split("@")[0] || "there";
    const greeting = isNewUser ? `Welcome, ${displayName}` : `Welcome back, ${displayName}`;
    const subtitle = isNewUser
        ? "Your workspace is ready. Build your first workflow and connect your tools."
        : "Here's a live snapshot of your workflows and execution health.";

    const successRate = stats && stats.total_runs > 0
        ? Math.round((stats.successful_runs / stats.total_runs) * 100)
        : null;

    const kpiCards = stats
        ? [
              {
                  title: "Total Workflows",
                  value: stats.total_workflows,
                  meta: `${stats.active_workflows} active`,
                  icon: Workflow,
                  tone: "text-zinc-700 dark:text-zinc-300"
              },
              {
                  title: "Active Workflows",
                  value: stats.active_workflows,
                  meta: stats.total_workflows > 0 ? "Ready to trigger" : "None active yet",
                  icon: Activity,
                  tone: "text-blue-600 dark:text-blue-400"
              },
              {
                  title: "Total Executions",
                  value: stats.total_runs,
                  meta: successRate !== null ? `${successRate}% success rate` : "No runs recorded",
                  icon: FolderKanban,
                  tone: "text-zinc-700 dark:text-zinc-300"
              },
              {
                  title: "Successful Runs",
                  value: stats.successful_runs,
                  meta: "Completed cleanly",
                  icon: CheckCircle2,
                  tone: "text-emerald-600 dark:text-emerald-400"
              },
              {
                  title: "Failed Runs",
                  value: stats.failed_runs,
                  meta: stats.failed_runs > 0 ? "Review in Executions" : "Zero errors",
                  icon: XCircle,
                  tone: stats.failed_runs > 0
                      ? "text-red-600 dark:text-red-400"
                      : "text-zinc-500 dark:text-zinc-400"
              }
          ]
        : [];

    const quickActions = [
        {
            title: "Build a Workflow",
            description: "Design triggers, AI actions, and HTTP/Slack nodes visually.",
            path: "/workflows",
            icon: Workflow
        },
        {
            title: "Inspect Executions",
            description: "Monitor queued BullMQ jobs and live SSE run logs.",
            path: "/executions",
            icon: Activity
        },
        {
            title: "Connect Integrations",
            description: "Configure encrypted SMTP, Slack, Discord, and AI keys.",
            path: "/integrations",
            icon: Plug
        },
        {
            title: "Manage Workspaces",
            description: "Organize teams, roles, and access control.",
            path: "/workspaces",
            icon: FolderKanban
        }
    ];

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            {/* Personalized Header */}
            <header className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end dark:border-zinc-800">
                <div>
                    <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                        Workspace / Overview
                    </p>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                        {greeting}
                    </h1>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                        {subtitle}
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => onNavigate("/executions")}
                        className="orq-press inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                        <Activity className="h-4 w-4" />
                        View Logs
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigate("/workflows")}
                        className="orq-press inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-500"
                    >
                        <Plus className="h-4 w-4" />
                        New Workflow
                    </button>
                </div>
            </header>

            {/* Loading Skeleton */}
            {loading && !stats && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {[1, 2, 3, 4, 5].map((item) => (
                        <div
                            key={item}
                            className="orq-shimmer h-28 rounded-xl border border-zinc-200 dark:border-zinc-800"
                        />
                    ))}
                </div>
            )}

            {/* Error State */}
            {error && (
                <div className="orq-modal-in rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                    {error}
                </div>
            )}

            {/* KPI Row */}
            {stats && (
                <>
                    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                        {kpiCards.map((card, idx) => {
                            const Icon = card.icon;
                            return (
                                <div
                                    key={card.title}
                                    style={{ "--stagger-i": idx }}
                                    className="orq-stagger orq-card-lift rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
                                >
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                            {card.title}
                                        </p>
                                        <Icon className={`h-4 w-4 ${card.tone}`} />
                                    </div>
                                    <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                                        <AnimatedNumber value={card.value} />
                                    </p>
                                    <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                        {card.meta}
                                    </p>
                                </div>
                            );
                        })}
                    </section>

                    {/* Engine Status + Quick Actions */}
                    <section className="grid gap-4 lg:grid-cols-3">
                        <div
                            style={{ "--stagger-i": 2 }}
                            className="orq-stagger rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                    System Status
                                </h2>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                                    Operational
                                </span>
                            </div>

                            <div className="mt-4 space-y-3 text-xs">
                                <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
                                    <span className="text-zinc-500 dark:text-zinc-400">API Connection</span>
                                    <span className="font-medium text-emerald-600 dark:text-emerald-400">Connected</span>
                                </div>
                                <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
                                    <span className="text-zinc-500 dark:text-zinc-400">Success Rate</span>
                                    <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                                        <AnimatedNumber value={successRate} suffix="%" />
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-zinc-500 dark:text-zinc-400">Credential Vault</span>
                                    <span className="font-mono text-zinc-700 dark:text-zinc-300">AES-256-GCM</span>
                                </div>
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
                            {quickActions.map((action, idx) => {
                                const Icon = action.icon;
                                return (
                                    <button
                                        key={action.path}
                                        type="button"
                                        style={{ "--stagger-i": idx + 3 }}
                                        onClick={() => onNavigate(action.path)}
                                        className="orq-stagger orq-card-lift orq-press orq-arrow-group group flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 text-left hover:border-blue-500/40 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-blue-500/40 dark:hover:bg-zinc-900"
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                                                <Icon className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                                                    {action.title}
                                                </p>
                                                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                                                    {action.description}
                                                </p>
                                            </div>
                                        </div>
                                        <ArrowRight className="orq-arrow mt-1 h-4 w-4 shrink-0 text-zinc-400 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}

function App() {
    const navigate = useNavigate();
    const location = useLocation();

    const [user, setUser] = useState(null);
    const [isNewUser, setIsNewUser] = useState(false);
    const [authChecking, setAuthChecking] = useState(true);

    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const handleLogout = useCallback(() => {
        clearToken();
        setLogoutConfirmOpen(false);
        setUser(null);
        setIsNewUser(false);
        setStats(null);
        setMobileMenuOpen(false);
        navigate("/");
    }, [navigate]);

    useEffect(() => {
        window.addEventListener("orqiva:unauthorized", handleLogout);
        return () => {
            window.removeEventListener("orqiva:unauthorized", handleLogout);
        };
    }, [handleLogout]);

    useEffect(() => {
        async function checkSession() {
            const token = getStoredToken();
            if (!token) {
                setAuthChecking(false);
                return;
            }

            try {
                const data = await getCurrentUser();
                setUser(data.user);
            } catch {
                clearToken();
                setUser(null);
            } finally {
                setAuthChecking(false);
            }
        }

        checkSession();
    }, []);

    useEffect(() => {
        if (!user) return;

        async function loadDashboard() {
            setLoading(true);
            setError("");
            try {
                const data = await getDashboardStats();
                setStats(data.stats);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        loadDashboard();
    }, [user, location.pathname]);

    const handleNavigate = (path) => {
        navigate(path);
        setMobileMenuOpen(false);
    };

    const requestLogout = () => {
        setMobileMenuOpen(false);
        setLogoutConfirmOpen(true);
    };

    // Public legal routes (accessible both signed-out and signed-in)
    if (location.pathname === "/terms") {
        return <TermsOfServicePage />;
    }
    if (location.pathname === "/privacy") {
        return <PrivacyPolicyPage />;
    }

    if (authChecking) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                Checking session...
            </div>
        );
    }

    if (!user) {
        return (
            <Routes>
                <Route path="/" element={<LandingPage user={null} />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route
                    path="/login"
                    element={
                        <LoginPage
                            onAuthSuccess={(loggedInUser, options) => {
                                setIsNewUser(Boolean(options?.isNewUser));
                                setUser(loggedInUser);
                                navigate("/", { replace: true });
                            }}
                            onSwitchToRegister={() => navigate("/register")}
                        />
                    }
                />
                <Route
                    path="/register"
                    element={
                        <RegisterPage
                            onAuthSuccess={(loggedInUser, options) => {
                                setIsNewUser(options?.isNewUser ?? true);
                                setUser(loggedInUser);
                                navigate("/", { replace: true });
                            }}
                            onSwitchToLogin={() => navigate("/login")}
                        />
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        );
    }

    const isEditorRoute = /^\/workflows\/\d+\/edit$/.test(location.pathname);

    if (isEditorRoute) {
        return (
            <Routes>
                <Route path="/workflows/:id/edit" element={<WorkflowEditorPage />} />
            </Routes>
        );
    }

    const currentTitle = PAGE_TITLES[location.pathname] || "Dashboard";
    const userInitials = getInitials(user.name, user.email);

    const renderNavGroups = (collapsed = false) => (
        <nav className={collapsed ? "flex flex-col items-center gap-4" : "space-y-6"}>
            {NAV_GROUPS.map((group, groupIndex) => (
                <div
                    key={group.label}
                    className={collapsed ? "flex w-full flex-col items-center" : ""}
                >
                    {collapsed ? (
                        groupIndex > 0 && (
                            <div className="mb-4 h-px w-8 bg-zinc-200 dark:bg-zinc-800" />
                        )
                    ) : (
                        <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                            {group.label}
                        </p>
                    )}

                    <div
                        className={
                            collapsed
                                ? "flex flex-col items-center gap-2.5"
                                : "space-y-1.5"
                        }
                    >
                        {group.items.map((item) => {
                            const Icon = item.icon;
                            const isActive = location.pathname === item.path;
                            return (
                                <button
                                    key={item.path}
                                    type="button"
                                    title={collapsed ? item.label : undefined}
                                    aria-label={collapsed ? item.label : undefined}
                                    onClick={() => handleNavigate(item.path)}
                                    className={`orq-press cursor-pointer rounded-lg text-sm font-medium ${
                                        collapsed
                                            ? "flex h-10 w-10 items-center justify-center"
                                            : "flex w-full items-center gap-3 px-3 py-2.5"
                                    } ${
                                        isActive
                                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                                            : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                                    }`}
                                >
                                    <Icon className="h-[18px] w-[18px] shrink-0" />
                                    {!collapsed && <span className="truncate">{item.label}</span>}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}
        </nav>
    );

    return (
        <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
            {/* Logout Confirmation Modal */}
            <LogoutConfirmModal
                open={logoutConfirmOpen}
                onCancel={() => setLogoutConfirmOpen(false)}
                onConfirm={handleLogout}
            />

            {/* Mobile Drawer Overlay */}
            {mobileMenuOpen && (
                <div
                    className="orq-backdrop-in fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] md:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            {/* Mobile Drawer Sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between border-r border-zinc-200 bg-white p-4 transition-transform duration-200 md:hidden dark:border-zinc-800 dark:bg-zinc-950 ${
                    mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
                }`}
            >
                <div>
                    <div className="mb-6 flex items-center justify-between px-1">
                        <OrqivaLogo size="md" />
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(false)}
                            aria-label="Close navigation menu"
                            className="orq-press inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    {renderNavGroups(false)}
                </div>

                <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                    <div className="flex items-center gap-3 px-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-white dark:text-zinc-950">
                            {userInitials}
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                {user.name}
                            </p>
                            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                {user.email}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={requestLogout}
                        className="orq-press mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-300 dark:hover:text-red-400"
                    >
                        <LogOut className="h-3.5 w-3.5" />
                        Log out
                    </button>
                </div>
            </aside>

            {/* Desktop Sidebar */}
            <aside
                className={`fixed left-0 top-0 z-30 hidden h-screen flex-col justify-between border-r border-zinc-200 bg-white transition-all duration-200 md:flex dark:border-zinc-800 dark:bg-zinc-950 ${
                    sidebarCollapsed ? "w-[76px] px-0 py-4" : "w-64 p-4"
                }`}
            >
                <div className={sidebarCollapsed ? "flex flex-col items-center" : ""}>
                    <div
                        className={`mb-8 flex items-center ${
                            sidebarCollapsed ? "justify-center" : "justify-between px-1"
                        }`}
                    >
                        {sidebarCollapsed ? (
                            <button
                                type="button"
                                onClick={() => setSidebarCollapsed(false)}
                                aria-label="Expand sidebar"
                                title="Expand sidebar"
                                className="orq-press flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                            >
                                <PanelLeftOpen className="h-[18px] w-[18px]" />
                            </button>
                        ) : (
                            <>
                                <OrqivaLogo size="md" />
                                <button
                                    type="button"
                                    onClick={() => setSidebarCollapsed(true)}
                                    aria-label="Collapse sidebar"
                                    title="Collapse sidebar"
                                    className="orq-press inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                                >
                                    <PanelLeftClose className="h-4 w-4" />
                                </button>
                            </>
                        )}
                    </div>

                    {renderNavGroups(sidebarCollapsed)}
                </div>

                <div
                    className={`border-t border-zinc-200 pt-4 dark:border-zinc-800 ${
                        sidebarCollapsed ? "flex flex-col items-center gap-3" : ""
                    }`}
                >
                    <div
                        className={`flex items-center gap-3 ${
                            sidebarCollapsed ? "justify-center" : "px-2"
                        }`}
                    >
                        <div
                            title={`${user.name} (${user.email})`}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-white dark:text-zinc-950"
                        >
                            {userInitials}
                        </div>
                        {!sidebarCollapsed && (
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                    {user.name}
                                </p>
                                <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                    {user.email}
                                </p>
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={requestLogout}
                        title={sidebarCollapsed ? "Log out" : undefined}
                        aria-label="Log out"
                        className={`orq-press cursor-pointer rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-300 dark:hover:text-red-400 ${
                            sidebarCollapsed
                                ? "flex h-10 w-10 items-center justify-center"
                                : "mt-3 flex w-full items-center justify-center gap-2 px-3 py-2"
                        }`}
                    >
                        <LogOut className="h-[18px] w-[18px] shrink-0" />
                        {!sidebarCollapsed && <span>Log out</span>}
                    </button>

                    {!sidebarCollapsed && (
                        <p className="mt-3 px-2 text-[11px] text-zinc-400 dark:text-zinc-600">
                            Orqiva v1.0
                        </p>
                    )}
                </div>
            </aside>

            {/* Main Content Area */}
            <div
                className={`min-h-screen transition-all duration-200 ${
                    sidebarCollapsed ? "md:pl-[76px]" : "md:pl-64"
                }`}
            >
                {/* Sticky Top Bar */}
                <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/85 px-4 backdrop-blur md:px-8 dark:border-zinc-800 dark:bg-zinc-950/85">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Open navigation menu"
                            className="orq-press inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 md:hidden dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                            <Menu className="h-4 w-4" />
                        </button>
                        <div className="flex items-center gap-2 text-sm">
                            <span className="hidden text-zinc-500 sm:inline dark:text-zinc-400">
                                Orqiva
                            </span>
                            <span className="hidden text-zinc-300 sm:inline dark:text-zinc-700">
                                /
                            </span>
                            <span className="font-semibold text-zinc-950 dark:text-white">
                                {currentTitle}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <ThemeToggle />
                    </div>
                </header>

                <main className="p-5 sm:p-8">
                    <div key={location.pathname} className="orq-page-in">
                        <Routes>
                            <Route
                                path="/"
                                element={
                                    <DashboardView
                                        user={user}
                                        isNewUser={isNewUser}
                                        stats={stats}
                                        loading={loading}
                                        error={error}
                                        onNavigate={handleNavigate}
                                    />
                                }
                            />
                            <Route path="/dashboard" element={<Navigate to="/" replace />} />
                            <Route path="/workspaces" element={<WorkspacesPage />} />
                            <Route path="/workflows" element={<WorkflowsPage />} />
                            <Route path="/executions" element={<ExecutionsPage />} />
                            <Route path="/integrations" element={<IntegrationsPage />} />
                            <Route
                                path="/settings"
                                element={<SettingsPage user={user} onUserUpdated={setUser} />}
                            />
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </div>
                </main>
            </div>
        </div>
    );
}

export default App;
