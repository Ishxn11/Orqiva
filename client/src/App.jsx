import { useCallback, useEffect, useState } from "react";
import { getDashboardStats } from "./services/api";
import {
    clearToken,
    getCurrentUser,
    getStoredToken
} from "./services/authService";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import WorkspacesPage from "./pages/WorkspacesPage";

function App() {
    const [user, setUser] = useState(null);
    const [authChecking, setAuthChecking] = useState(true);
    const [authView, setAuthView] = useState("login");
    const [activeTab, setActiveTab] = useState("dashboard");

    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const handleLogout = useCallback(() => {
        clearToken();
        setUser(null);
        setStats(null);
        setActiveTab("dashboard");
        setAuthView("login");
    }, []);

    // Listen for mid-session 401 responses and auto-logout cleanly
    useEffect(() => {
        window.addEventListener("orqiva:unauthorized", handleLogout);
        return () => {
            window.removeEventListener("orqiva:unauthorized", handleLogout);
        };
    }, [handleLogout]);

    // Restore session on page reload via GET /api/auth/me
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

    // Load dashboard stats when logged in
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
    }, [user]);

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

    const cards = stats ? [
        { title: "Total Workflows", value: stats.total_workflows },
        { title: "Active Workflows", value: stats.active_workflows },
        { title: "Total Executions", value: stats.total_runs },
        { title: "Successful Runs", value: stats.successful_runs },
        { title: "Failed Runs", value: stats.failed_runs }
    ] : [];

    return (
        <div className="min-h-screen bg-zinc-950 text-white">
            {/* Mobile Top Bar (visible below md / 768px) */}
            <header className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-3 md:hidden">
                <h1 className="text-lg font-bold tracking-tight">
                    Orq<span className="text-blue-400">iva</span>
                </h1>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setActiveTab("dashboard")}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium ${
                            activeTab === "dashboard"
                                ? "bg-blue-500/15 text-blue-400"
                                : "text-zinc-400"
                        }`}
                    >
                        Dashboard
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab("workspaces")}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium ${
                            activeTab === "workspaces"
                                ? "bg-blue-500/15 text-blue-400"
                                : "text-zinc-400"
                        }`}
                    >
                        Workspaces
                    </button>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="cursor-pointer rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-red-500/50 hover:text-red-400"
                    >
                        Log out
                    </button>
                </div>
            </header>

            {/* Desktop Sidebar (visible at md / 768px and above) */}
            <aside className="fixed left-0 top-0 hidden h-screen w-64 flex-col justify-between border-r border-zinc-800 bg-zinc-900 p-6 md:flex">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Orq<span className="text-blue-400">iva</span>
                    </h1>

                    <p className="mt-2 text-sm text-zinc-500">
                        Workflow Automation
                    </p>

                    <nav className="mt-12 space-y-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab("dashboard")}
                            className={`w-full cursor-pointer rounded-lg px-4 py-3 text-left transition ${
                                activeTab === "dashboard"
                                    ? "bg-blue-500/15 text-blue-400"
                                    : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
                            }`}
                        >
                            Dashboard
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab("workspaces")}
                            className={`w-full cursor-pointer rounded-lg px-4 py-3 text-left transition ${
                                activeTab === "workspaces"
                                    ? "bg-blue-500/15 text-blue-400"
                                    : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
                            }`}
                        >
                            Workspaces
                        </button>

                        <div className="px-4 py-3 text-zinc-500">
                            Workflows
                        </div>

                        <div className="px-4 py-3 text-zinc-500">
                            Executions
                        </div>

                        <div className="px-4 py-3 text-zinc-500">
                            Integrations
                        </div>

                        <div className="px-4 py-3 text-zinc-500">
                            Settings
                        </div>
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
                {activeTab === "workspaces" ? (
                    <WorkspacesPage />
                ) : (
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
                                        Your Orqiva foundation is ready.
                                        Workflow creation will be added in the
                                        next milestone.
                                    </p>
                                </section>
                            </>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}

export default App;