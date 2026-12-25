import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    Activity,
    AlertCircle,
    CheckCircle2,
    Clock,
    ExternalLink,
    Layers,
    Loader2,
    Radio,
    RefreshCw,
    RotateCcw,
    Terminal,
    XCircle
} from "lucide-react";
import {
    getRunDetails,
    getRuns,
    getWorkflows,
    getWorkspaces,
    runWorkflow
} from "../services/api";

const RAW_API_URL = (
    import.meta.env.VITE_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "");
const API_BASE_URL = RAW_API_URL.endsWith("/api")
    ? RAW_API_URL
    : `${RAW_API_URL}/api`;

const STATUS_STYLES = {
    completed: {
        badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        dot: "bg-emerald-500"
    },
    failed: {
        badge: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
        dot: "bg-red-500"
    },
    running: {
        badge: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
        dot: "bg-blue-500 animate-pulse"
    },
    queued: {
        badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
        dot: "bg-amber-500"
    },
    cancelled: {
        badge: "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
        dot: "bg-zinc-400"
    }
};

function readAuthToken() {
    const directKeys = ["orqiva_token", "token", "accessToken", "authToken"];
    for (const key of directKeys) {
        const val = localStorage.getItem(key);
        if (val && val.split(".").length === 3) return val;
    }
    for (let i = 0; i < localStorage.length; i += 1) {
        const val = localStorage.getItem(localStorage.key(i));
        if (val && val.startsWith("eyJ") && val.split(".").length === 3) {
            return val;
        }
    }
    return null;
}

function formatDateTime(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function formatDuration(startedAt, completedAt) {
    if (!startedAt || !completedAt) return "—";
    const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
    if (ms < 1000) return `${Math.max(0, ms)} ms`;
    return `${(ms / 1000).toFixed(2)} s`;
}

function StatusPill({ status }) {
    const style = STATUS_STYLES[status] || STATUS_STYLES.queued;
    return (
        <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${style.badge}`}
        >
            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
            {status}
        </span>
    );
}

function ExecutionsPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const initialRunId = searchParams.get("runId");

    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
    const [workflows, setWorkflows] = useState([]);
    const [workflowFilter, setWorkflowFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [runs, setRuns] = useState([]);
    const [selectedRunId, setSelectedRunId] = useState(initialRunId || null);
    const [runDetails, setRunDetails] = useState(null);

    const [loadingRuns, setLoadingRuns] = useState(true);
    const [loadingLogs, setLoadingLogs] = useState(false);
    const [replaying, setReplaying] = useState(false);
    const [streamStatus, setStreamStatus] = useState("connecting");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const selectedRunIdRef = useRef(selectedRunId);
    const loadRunsRef = useRef(null);

    useEffect(() => {
        selectedRunIdRef.current = selectedRunId;
    }, [selectedRunId]);

    useEffect(() => {
        if (!notice) return undefined;
        const t = setTimeout(() => setNotice(""), 4000);
        return () => clearTimeout(t);
    }, [notice]);

    useEffect(() => {
        async function loadWorkspaces() {
            try {
                const data = await getWorkspaces();
                setWorkspaces(data.workspaces || []);
                if (data.workspaces?.length > 0) {
                    setSelectedWorkspaceId(String(data.workspaces[0].workspace_id));
                } else {
                    setLoadingRuns(false);
                }
            } catch (err) {
                setError(err.message);
                setLoadingRuns(false);
            }
        }

        loadWorkspaces();
    }, []);

    useEffect(() => {
        if (!selectedWorkspaceId) return;

        async function loadWorkspaceWorkflows() {
            try {
                const data = await getWorkflows({ workspaceId: selectedWorkspaceId });
                setWorkflows(data.workflows || []);
            } catch {
                setWorkflows([]);
            }
        }

        loadWorkspaceWorkflows();
    }, [selectedWorkspaceId]);

    const loadRuns = useCallback(
        async ({ silent = false } = {}) => {
            if (!selectedWorkspaceId) {
                setRuns([]);
                setLoadingRuns(false);
                return;
            }

            if (!silent) {
                setLoadingRuns(true);
            }
            setError("");
            try {
                const data = await getRuns({
                    workspaceId: selectedWorkspaceId,
                    workflowId: workflowFilter,
                    status: statusFilter
                });
                const fetchedRuns = data.runs || [];
                setRuns(fetchedRuns);

                if (fetchedRuns.length > 0) {
                    setSelectedRunId((prev) => {
                        if (
                            prev &&
                            fetchedRuns.some((r) => String(r.run_id) === String(prev))
                        ) {
                            return prev;
                        }
                        return String(fetchedRuns[0].run_id);
                    });
                } else {
                    setSelectedRunId(null);
                    setRunDetails(null);
                }
            } catch (err) {
                if (!silent) {
                    setError(err.message);
                }
            } finally {
                if (!silent) {
                    setLoadingRuns(false);
                }
            }
        },
        [selectedWorkspaceId, workflowFilter, statusFilter]
    );

    useEffect(() => {
        loadRunsRef.current = loadRuns;
    }, [loadRuns]);

    useEffect(() => {
        loadRuns();
    }, [loadRuns]);

    useEffect(() => {
        if (!selectedRunId) {
            setRunDetails(null);
            return;
        }

        async function loadDetails() {
            setLoadingLogs(true);
            try {
                const data = await getRunDetails(selectedRunId);
                setRunDetails(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoadingLogs(false);
            }
        }

        loadDetails();
    }, [selectedRunId]);

    // Real-time SSE stream per workspace via Redis Pub/Sub
    useEffect(() => {
        if (!selectedWorkspaceId) return undefined;

        const token = readAuthToken();
        if (!token) {
            setStreamStatus("disconnected");
            return undefined;
        }

        let cancelled = false;
        let retryTimer = null;
        let controller = null;

        const handleStreamEvent = (eventName, payload) => {
            if (eventName === "connected") {
                setStreamStatus("live");
                return;
            }

            if (eventName !== "run_update" || !payload) return;

            const eventRunId = String(payload.runId || "");
            const activeRunId = String(selectedRunIdRef.current || "");

            if (payload.type === "run:queued") {
                loadRunsRef.current?.({ silent: true });
                return;
            }

            if (
                payload.type === "run:started" ||
                payload.type === "run:completed" ||
                payload.type === "run:failed"
            ) {
                setRuns((prev) =>
                    prev.map((r) =>
                        String(r.run_id) === eventRunId
                            ? {
                                  ...r,
                                  status: payload.status || r.status,
                                  started_at: payload.startedAt || r.started_at,
                                  completed_at: payload.completedAt || r.completed_at
                              }
                            : r
                    )
                );

                if (eventRunId && eventRunId === activeRunId) {
                    setRunDetails((prev) =>
                        prev?.run && String(prev.run.run_id) === eventRunId
                            ? {
                                  ...prev,
                                  run: {
                                      ...prev.run,
                                      status: payload.status || prev.run.status,
                                      started_at:
                                          payload.startedAt || prev.run.started_at,
                                      completed_at:
                                          payload.completedAt || prev.run.completed_at
                                  }
                              }
                            : prev
                    );
                }

                if (payload.type === "run:completed" || payload.type === "run:failed") {
                    loadRunsRef.current?.({ silent: true });
                }
                return;
            }

            if (payload.type === "node:completed" || payload.type === "node:failed") {
                setRuns((prev) =>
                    prev.map((r) =>
                        String(r.run_id) === eventRunId
                            ? { ...r, step_count: Number(r.step_count || 0) + 1 }
                            : r
                    )
                );

                if (eventRunId && eventRunId === activeRunId && payload.log) {
                    setRunDetails((prev) => {
                        if (!prev?.run || String(prev.run.run_id) !== eventRunId) {
                            return prev;
                        }
                        const existingLogs = prev.logs || [];
                        const alreadyExists = existingLogs.some(
                            (l) => String(l.log_id) === String(payload.log.log_id)
                        );
                        if (alreadyExists) return prev;
                        return {
                            ...prev,
                            logs: [...existingLogs, payload.log]
                        };
                    });
                }
            }
        };

        const connect = async () => {
            if (cancelled) return;
            controller = new AbortController();
            setStreamStatus("connecting");

            try {
                const res = await fetch(
                    `${API_BASE_URL}/runs/stream?workspaceId=${encodeURIComponent(
                        selectedWorkspaceId
                    )}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                            Accept: "text/event-stream"
                        },
                        signal: controller.signal
                    }
                );

                if (!res.ok || !res.body) {
                    throw new Error(`Stream connection failed (${res.status})`);
                }

                const reader = res.body.getReader();
                const decoder = new TextDecoder("utf-8");
                let buffer = "";

                while (!cancelled) {
                    const { value, done } = await reader.read();
                    if (done) break;

                    buffer += decoder
                        .decode(value, { stream: true })
                        .replace(/\r\n/g, "\n");

                    let boundary = buffer.indexOf("\n\n");
                    while (boundary !== -1) {
                        const rawFrame = buffer.slice(0, boundary);
                        buffer = buffer.slice(boundary + 2);

                        let eventName = "message";
                        const dataLines = [];

                        for (const line of rawFrame.split("\n")) {
                            if (!line || line.startsWith(":")) continue;
                            if (line.startsWith("event:")) {
                                eventName = line.slice(6).trim();
                            } else if (line.startsWith("data:")) {
                                dataLines.push(line.slice(5).trim());
                            }
                        }

                        if (dataLines.length > 0) {
                            try {
                                const parsed = JSON.parse(dataLines.join("\n"));
                                handleStreamEvent(eventName, parsed);
                            } catch {
                                // Ignore malformed frames
                            }
                        }

                        boundary = buffer.indexOf("\n\n");
                    }
                }
            } catch (err) {
                if (err?.name === "AbortError" || cancelled) return;
            }

            if (!cancelled) {
                setStreamStatus("reconnecting");
                retryTimer = setTimeout(connect, 3000);
            }
        };

        connect();

        return () => {
            cancelled = true;
            if (retryTimer) clearTimeout(retryTimer);
            controller?.abort();
        };
    }, [selectedWorkspaceId]);

    async function handleReplayRun() {
        const currentRun = runDetails?.run;
        if (!currentRun?.workflow_id || replaying) return;

        setReplaying(true);
        setError("");
        setNotice("");

        try {
            const payload =
                currentRun.trigger_payload && typeof currentRun.trigger_payload === "object"
                    ? currentRun.trigger_payload
                    : {};

            const res = await runWorkflow(currentRun.workflow_id, payload);
            const newRunId = res?.run?.run_id || res?.runId || res?.run_id;

            await loadRuns({ silent: true });

            if (newRunId) {
                setSelectedRunId(String(newRunId));
                setNotice(
                    `Replayed "${currentRun.workflow_name}" as Run #${newRunId}.`
                );
            } else {
                setNotice(`Replayed "${currentRun.workflow_name}".`);
            }
        } catch (err) {
            setError(err.message || "Failed to replay workflow run.");
        } finally {
            setReplaying(false);
        }
    }

    const streamBadge =
        streamStatus === "live"
            ? {
                  label: "Live",
                  classes:
                      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                  dot: "bg-emerald-500 animate-pulse"
              }
            : {
                  label:
                      streamStatus === "reconnecting"
                          ? "Reconnecting..."
                          : "Connecting...",
                  classes:
                      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
                  dot: "bg-amber-500"
              };

    const completedCount = runs.filter((r) => r.status === "completed").length;
    const failedCount = runs.filter((r) => r.status === "failed").length;
    const activeCount = runs.filter(
        (r) => r.status === "running" || r.status === "queued"
    ).length;

    const kpiItems = [
        {
            label: "Visible Runs",
            value: runs.length,
            icon: Layers,
            tone: "text-blue-600 dark:text-blue-400"
        },
        {
            label: "Completed",
            value: completedCount,
            icon: CheckCircle2,
            tone: "text-emerald-600 dark:text-emerald-400"
        },
        {
            label: "Failed",
            value: failedCount,
            icon: XCircle,
            tone: "text-red-600 dark:text-red-400"
        },
        {
            label: "In Progress",
            value: activeCount,
            icon: Activity,
            tone: "text-amber-600 dark:text-amber-400"
        }
    ];

    const isSelectedFailed = runDetails?.run?.status === "failed";

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            {/* Header */}
            <header className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end dark:border-zinc-800">
                <div>
                    <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                        Platform / Executions
                    </p>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                        Execution History
                    </h1>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                        Inspect queued jobs, trigger payloads, replay runs, and watch live step output.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <span
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${streamBadge.classes}`}
                    >
                        <span className={`h-2 w-2 rounded-full ${streamBadge.dot}`} />
                        <Radio className="h-3.5 w-3.5" />
                        {streamBadge.label}
                    </span>

                    <button
                        type="button"
                        onClick={() => loadRuns()}
                        className="orq-press inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </button>
                </div>
            </header>

            {error && (
                <div className="orq-modal-in flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {notice && (
                <div className="orq-modal-in flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="orq-success-pop mt-0.5 h-4 w-4 shrink-0" />
                    <span>{notice}</span>
                </div>
            )}

            {/* Summary Strip */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {kpiItems.map((item, idx) => {
                    const Icon = item.icon;
                    return (
                        <div
                            key={item.label}
                            style={{ "--stagger-i": idx }}
                            className="orq-stagger orq-card-lift rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    {item.label}
                                </span>
                                <Icon className={`h-4 w-4 ${item.tone}`} />
                            </div>
                            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                                {item.value}
                            </p>
                        </div>
                    );
                })}
            </section>

            {/* Filters Bar */}
            <section className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 md:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Workspace
                    </label>
                    <select
                        value={selectedWorkspaceId}
                        onChange={(e) => {
                            setSelectedWorkspaceId(e.target.value);
                            setWorkflowFilter("");
                        }}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                    >
                        {workspaces.map((ws) => (
                            <option key={ws.workspace_id} value={ws.workspace_id}>
                                {ws.workspace_name}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Workflow
                    </label>
                    <select
                        value={workflowFilter}
                        onChange={(e) => setWorkflowFilter(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                    >
                        <option value="">All Workflows</option>
                        {workflows.map((wf) => (
                            <option key={wf.workflow_id} value={wf.workflow_id}>
                                {wf.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Status
                    </label>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                    >
                        <option value="all">All Statuses</option>
                        <option value="completed">Completed</option>
                        <option value="failed">Failed</option>
                        <option value="running">Running</option>
                        <option value="queued">Queued</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
            </section>

            {/* Runs List & Log Inspector */}
            <div className="grid gap-6 lg:grid-cols-12">
                {/* Left: Runs Feed */}
                <section className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div className="flex items-center justify-between border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                            Recent Runs
                        </h2>
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                            {runs.length}
                        </span>
                    </div>

                    {loadingRuns ? (
                        <div className="mt-4 space-y-2.5">
                            {[1, 2, 3].map((n) => (
                                <div
                                    key={n}
                                    className="orq-shimmer h-20 rounded-lg border border-zinc-200 dark:border-zinc-800"
                                />
                            ))}
                        </div>
                    ) : runs.length === 0 ? (
                        <div className="mt-6 rounded-xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-800">
                            <Activity className="mx-auto h-8 w-8 text-zinc-400 dark:text-zinc-600" />
                            <p className="mt-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                No executions recorded
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Open any workflow and click Run to inspect live logs here.
                            </p>
                        </div>
                    ) : (
                        <div className="mt-4 max-h-[620px] space-y-2.5 overflow-y-auto pr-1">
                            {runs.map((run, idx) => {
                                const isSelected =
                                    String(run.run_id) === String(selectedRunId);

                                return (
                                    <button
                                        key={run.run_id}
                                        type="button"
                                        style={{ "--stagger-i": idx }}
                                        onClick={() => setSelectedRunId(String(run.run_id))}
                                        className={`orq-stagger orq-press w-full cursor-pointer rounded-xl border p-3.5 text-left ${
                                            isSelected
                                                ? "border-blue-500/60 bg-blue-500/[0.06] ring-1 ring-blue-500/20 dark:border-blue-500/50 dark:bg-blue-500/10"
                                                : "border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate text-sm font-semibold text-zinc-950 dark:text-white">
                                                {run.workflow_name}
                                            </span>
                                            <StatusPill status={run.status} />
                                        </div>

                                        <div className="mt-2 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                                            <span className="font-mono text-[11px] tabular-nums">
                                                Run #{run.run_id} · {run.step_count} steps
                                            </span>
                                            <span className="font-mono text-[11px] tabular-nums">
                                                {formatDuration(
                                                    run.started_at,
                                                    run.completed_at
                                                )}
                                            </span>
                                        </div>

                                        <p className="mt-1 text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                                            {formatDateTime(run.created_at)}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Right: Execution Log Inspector */}
                <section className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                        <div className="flex items-center gap-2">
                            <Terminal className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                Execution Log Inspector
                            </h2>
                        </div>

                        {runDetails?.run && (
                            <div className="flex flex-wrap items-center gap-2">
                                <StatusPill status={runDetails.run.status} />

                                {runDetails.run.workflow_id && (
                                    <>
                                        <button
                                            type="button"
                                            disabled={replaying}
                                            onClick={handleReplayRun}
                                            className={`orq-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
                                                isSelectedFailed
                                                    ? "bg-blue-600 text-white hover:bg-blue-500"
                                                    : "border border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                                            }`}
                                        >
                                            {replaying ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                    Replaying…
                                                </>
                                            ) : (
                                                <>
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    {isSelectedFailed ? "Retry Run" : "Replay Run"}
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                navigate(
                                                    `/workflows/${runDetails.run.workflow_id}/edit`
                                                )
                                            }
                                            title="Open workflow canvas"
                                            className="orq-press inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                        >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            Canvas
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    {loadingLogs ? (
                        <div className="mt-4 space-y-3">
                            <div className="orq-shimmer h-28 rounded-xl border border-zinc-200 dark:border-zinc-800" />
                            <div className="orq-shimmer h-24 rounded-xl border border-zinc-200 dark:border-zinc-800" />
                        </div>
                    ) : !runDetails?.run ? (
                        <div className="mt-6 rounded-xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
                            <Terminal className="mx-auto h-8 w-8 text-zinc-400 dark:text-zinc-600" />
                            <p className="mt-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                Select a run to inspect
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Trigger payloads and step-by-step outputs will appear here.
                            </p>
                        </div>
                    ) : (
                        <div key={runDetails.run.run_id} className="orq-modal-in mt-4 space-y-5">
                            {/* Run Metadata & Trigger Payload */}
                            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                                        {runDetails.run.workflow_name}{" "}
                                        <span className="font-mono text-xs font-normal text-zinc-500">
                                            #{runDetails.run.run_id}
                                        </span>
                                    </p>
                                    <p className="flex items-center gap-1.5 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                                        <Clock className="h-3.5 w-3.5" />
                                        {formatDateTime(runDetails.run.started_at)} ·{" "}
                                        {formatDuration(
                                            runDetails.run.started_at,
                                            runDetails.run.completed_at
                                        )}
                                    </p>
                                </div>

                                <div className="mt-3">
                                    <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                                        Trigger Payload
                                    </p>
                                    <pre className="mt-1.5 max-h-36 overflow-auto rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                                        {JSON.stringify(
                                            runDetails.run.trigger_payload || {},
                                            null,
                                            2
                                        )}
                                    </pre>
                                </div>
                            </div>

                            {/* Executed Steps Timeline */}
                            <div>
                                <p className="mb-3 text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                                    Executed Steps ({(runDetails.logs || []).length})
                                </p>

                                <div className="space-y-3">
                                    {(runDetails.logs || []).map((log, index) => {
                                        const isFailed = log.status === "failed";
                                        const nodeName =
                                            log.output?.node_name || `Step ${index + 1}`;
                                        const subtype = log.output?.subtype || "node";

                                        return (
                                            <div
                                                key={log.log_id}
                                                style={{ "--stagger-i": index }}
                                                className="orq-stagger relative"
                                            >
                                                <div
                                                    className={`rounded-xl border p-4 ${
                                                        isFailed
                                                            ? "border-red-500/30 bg-red-500/[0.04]"
                                                            : "border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-950/60"
                                                    }`}
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2">
                                                            {isFailed ? (
                                                                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                                                            ) : (
                                                                <CheckCircle2 className="orq-success-pop h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                                            )}
                                                            <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                                                                {index + 1}. {nodeName}
                                                            </span>
                                                            <span className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                                                                {subtype.replace(/_/g, " ")}
                                                            </span>
                                                        </div>

                                                        <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                                                            {formatDateTime(log.created_at)}
                                                        </span>
                                                    </div>

                                                    {log.error_message && (
                                                        <div className="mt-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-600 dark:text-red-400">
                                                            {log.error_message}
                                                        </div>
                                                    )}

                                                    {log.output?.result !== undefined && (
                                                        <pre className="mt-2.5 max-h-48 overflow-auto rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                                                            {JSON.stringify(
                                                                log.output.result,
                                                                null,
                                                                2
                                                            )}
                                                        </pre>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

export default ExecutionsPage;
