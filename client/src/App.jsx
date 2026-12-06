
import { useEffect, useState } from "react";
import { getDashboardStats } from "./services/api";

function App() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadDashboard() {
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
    }, []);

    const cards = stats ? [
        {
            title: "Total Workflows",
            value: stats.total_workflows,
        },
        {
            title: "Active Workflows",
            value: stats.active_workflows,
        },
        {
            title: "Total Executions",
            value: stats.total_runs,
        },
        {
            title: "Successful Runs",
            value: stats.successful_runs,
        },
        {
            title: "Failed Runs",
            value: stats.failed_runs,
        },
    ] : [];

    return (
        <div className="min-h-screen bg-zinc-950 text-white">

            <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-zinc-800 bg-zinc-900 p-6 md:block">

                <h1 className="text-2xl font-bold tracking-tight">
                    Orq<span className="text-blue-400">iva</span>
                </h1>

                <p className="mt-2 text-sm text-zinc-500">
                    Workflow Automation
                </p>

                <nav className="mt-12 space-y-3">
                    <div className="rounded-lg bg-blue-500/15 px-4 py-3 text-blue-400">
                        Dashboard
                    </div>

                    <div className="px-4 py-3 text-zinc-400">
                        Workflows
                    </div>

                    <div className="px-4 py-3 text-zinc-400">
                        Executions
                    </div>

                    <div className="px-4 py-3 text-zinc-400">
                        Integrations
                    </div>

                    <div className="px-4 py-3 text-zinc-400">
                        Settings
                    </div>
                </nav>

                <div className="absolute bottom-8 text-xs text-zinc-600">
                    Orqiva v0.1.0
                </div>
            </aside>

            <main className="p-6 md:ml-64 md:p-10">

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

            </main>
        </div>
    );
}

export default App;
