import { useCallback, useEffect, useState } from "react";
import {
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigate
} from "react-router-dom";
import { getDashboardStats } from "./services/api";
import {
    clearToken,
    getCurrentUser,
    getStoredToken
} from "./services/authService";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import WorkspacesPage from "./pages/WorkspacesPage";
import WorkflowsPage from "./pages/WorkflowsPage";
import WorkflowEditorPage from "./pages/WorkflowEditorPage";
import ExecutionsPage from "./pages/ExecutionsPage";
import IntegrationsPage from "./pages/IntegrationsPage";
import SettingsPage from "./pages/SettingsPage";
import { PrivacyPolicyPage, TermsOfServicePage } from "./pages/LegalPages";

function DashboardView({ stats, loading, error }) {
    const cards = stats ? [
        { title: "Total Workflows", value: stats.total_workflows },
        { title: "Active Workflows", value: stats.active_workflows },
        { title: "Total Executions", value: stats.total_runs },
        { title: "Successful Runs", value: stats.successful_runs },
        { title: "Failed Runs", value: stats.failed_runs }
    ] : [];

    return (
        <>
            <header className="mb-10">
                <p className="text-sm text-zinc-500">
                    WORKSPACE / OVERVIEW
                </p>

                <h2 className="mt-2 text-3xl font-bold">
                    Dashboard
                </h2>

                <p className="mt-2 text-zinc-400">
                    Manage and monitor your automations.
                </p>
            </header>

            {loading && (
                <p className="text-zinc-400">
                    Loading dashboard...
                </p>
            )}

            {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-400">
                    {error}
                </div>
            )}

            {stats && (
                <>
                    <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                        {cards.map((card) => (
                            <div
                                key={card.title}
                                className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"
                            >
                                <p className="text-sm text-zinc-400">
                                    {card.title}
                                </p>

                                <h3 className="mt-4 text-4xl font-bold">
                                    {card.value}
                                </h3>
                            </div>
                        ))}
                    </section>

                    <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                        <h3 className="text-lg font-semibold">
                            System Status
                        </h3>

                        <div className="mt-5 flex items-center gap-3">
                            <span className="h-3 w-3 rounded-full bg-green-500"></span>

                            <p className="text-sm text-zinc-300">
                                Backend connected and dashboard data loaded.
                            </p>
                        </div>

                        <p className="mt-4 text-sm text-zinc-500">
                            Your Orqiva engine is live. Build workflows and inspect runs under Executions.
                        </p>
                    </section>
                </>
            )}
        </>
    );
}

function App() {
    const navigate = useNavigate();
    const location = useLocation();

    const [user, setUser] = useState(null);
    const [authChecking, setAuthChecking] = useState(true);
    const [authView, setAuthView] = useState("login");

    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const handleLogout = useCallback(() => {
        clearToken();
        setUser(null);
        setStats(null);
        setAuthView("login");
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

    // Public legal routes (accessible both signed-out and signed-in)
    if (location.pathname === "/terms") {
        return <TermsOfServicePage />;
    }
    if (location.pathname === "/privacy") {
        return <PrivacyPolicyPage />;
    }

    if (authChecking) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-400">
                Checking session...
            </div>
        );
    }

    if (!user) {
        if (authView === "register") {
            return (
                <RegisterPage
                    onAuthSuccess={(loggedInUser) => setUser(loggedInUser)}
                    onSwitchToLogin={() => setAuthView("login")}
                />
            );
        }

        return (
            <LoginPage
                onAuthSuccess={(loggedInUser) => setUser(loggedInUser)}
                onSwitchToRegister={() => setAuthView("register")}
            />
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

    const navItems = [
        { label: "Dashboard", path: "/" },
        { label: "Workspaces", path: "/workspaces" },
        { label: "Workflows", path: "/workflows" },
        { label: "Executions", path: "/executions" },
        { label: "Integrations", path: "/integrations" },
        { label: "Settings", path: "/settings" }
    ];

    return (
        <div className="min-h-screen bg-zinc-950 text-white">
            {/* Mobile Top Bar */}
            <header className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-3 md:hidden">
                <h1 className="text-lg font-bold tracking-tight">
                    Orq<span className="text-blue-400">iva</span>
                </h1>

                <div className="flex flex-wrap items-center gap-1.5">
                    {navItems.map((item) => (
                        <button
                            key={item.path}
                            type="button"
                            onClick={() => navigate(item.path)}
                            className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                                location.pathname === item.path
                                    ? "bg-blue-500/15 text-blue-400"
                                    : "text-zinc-400"
                            }`}
                        >
                            {item.label}
                        </button>
                    ))}

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="cursor-pointer rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-red-500/50 hover:text-red-400"
                    >
                        Log out
                    </button>
                </div>
            </header>

            {/* Desktop Sidebar */}
            <aside className="fixed left-0 top-0 hidden h-screen w-64 flex-col justify-between border-r border-zinc-800 bg-zinc-900 p-6 md:flex">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Orq<span className="text-blue-400">iva</span>
                    </h1>

                    <p className="mt-2 text-sm text-zinc-500">
                        Workflow Automation
                    </p>

                    <nav className="mt-12 space-y-2">
                        {navItems.map((item) => (
                            <button
                                key={item.path}
                                type="button"
                                onClick={() => navigate(item.path)}
                                className={`w-full cursor-pointer rounded-lg px-4 py-3 text-left transition ${
                                    location.pathname === item.path
                                        ? "bg-blue-500/15 text-blue-400"
                                        : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="border-t border-zinc-800 pt-4">
                    <p className="truncate text-sm font-medium text-zinc-200">
                        {user.name}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                        {user.email}
                    </p>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-4 w-full cursor-pointer rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400"
                    >
                        Log out
                    </button>

                    <div className="mt-4 text-xs text-zinc-600">
                        Orqiva v0.1.0
                    </div>
                </div>
            </aside>

            <main className="p-6 md:ml-64 md:p-10">
                <Routes>
                    <Route
                        path="/"
                        element={<DashboardView stats={stats} loading={loading} error={error} />}
                    />
                    <Route path="/workspaces" element={<WorkspacesPage />} />
                    <Route path="/workflows" element={<WorkflowsPage />} />
                    <Route path="/executions" element={<ExecutionsPage />} />
                    <Route path="/integrations" element={<IntegrationsPage />} />
                    <Route path="/settings" element={<SettingsPage user={user} onUserUpdated={setUser} />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </main>
        </div>
    );
}

export default App;