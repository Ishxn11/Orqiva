import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    Activity,
    AlertCircle,
    CheckCircle2,
    Clock,
    Radio,
    RefreshCw
} from "lucide-react";
import {
    getRunDetails,
    getRuns,
    getWorkflows,
    getWorkspaces
} from "../services/api";

const RAW_API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");
const API_BASE_URL = RAW_API_URL.endsWith("/api")
    ? RAW_API_URL
    : `${RAW_API_URL}/api`;

const STATUS_BADGES = {
    completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    failed: "border-red-500/30 bg-red-500/10 text-red-400",
    running: "border-blue-500/30 bg-blue-500/10 text-blue-400",
    queued: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    cancelled: "border-zinc-700 bg-zinc-800 text-zinc-400"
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

function ExecutionsPage() {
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
    const [streamStatus, setStreamStatus] = useState("connecting");
    const [error, setError] = useState("");

    const selectedRunIdRef = useRef(selectedRunId);
    const loadRunsRef = useRef(null);

    useEffect(() => {
        selectedRunIdRef.current = selectedRunId;
    }, [selectedRunId]);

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

    const streamBadge =
        streamStatus === "live"
            ? {
                  label: "Live",
                  classes:
                      "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
                  dot: "bg-emerald-400 animate-pulse"
              }
            : {
                  label:
                      streamStatus === "reconnecting"
                          ? "Reconnecting..."
                          : "Connecting...",
                  classes: "border-amber-500/30 bg-amber-500/10 text-amber-400",
                  dot: "bg-amber-400"
              };

    return (
        <div>
            <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm text-zinc-500">
                        AUTOMATION / EXECUTIONS
                    </p>
                    <h2 className="mt-2 text-3xl font-bold">
                        Execution History
                    </h2>
                    <p className="mt-2 text-zinc-400">
                        Inspect workflow runs, trigger payloads, and live node-by-node execution logs.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <span
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${streamBadge.classes}`}
                    >
                        <span
                            className={`h-2 w-2 rounded-full ${streamBadge.dot}`}
                        />
                        <Radio className="h-3.5 w-3.5" />
                        {streamBadge.label}
                    </span>

                    <button
                        type="button"
                        onClick={() => loadRuns()}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800"
                    >
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </button>
                </div>
            </header>

            {error && (
                <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                    {error}
                </div>
            )}

            {/* Filters Bar */}
            <section className="mb-6 grid gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 md:grid-cols-3">
                <div>
                    <label className="mb-1 block text-xs text-zinc-500">
                        Workspace
                    </label>
                    <select
                        value={selectedWorkspaceId}
                        onChange={(e) => {
                            setSelectedWorkspaceId(e.target.value);
                            setWorkflowFilter("");
                        }}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                    >
                        {workspaces.map((ws) => (
                            <option key={ws.workspace_id} value={ws.workspace_id}>
                                {ws.workspace_name}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="mb-1 block text-xs text-zinc-500">
                        Workflow
                    </label>
                    <select
                        value={workflowFilter}
                        onChange={(e) => setWorkflowFilter(e.target.value)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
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
                    <label className="mb-1 block text-xs text-zinc-500">
                        Status
                    </label>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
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
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 lg:col-span-5">
                    <h3 className="text-sm font-semibold text-white">
                        Recent Runs ({runs.length})
                    </h3>

                    {loadingRuns ? (
                        <p className="mt-4 text-sm text-zinc-400">Loading runs...</p>
                    ) : runs.length === 0 ? (
                        <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center">
                            <Activity className="mx-auto h-8 w-8 text-zinc-600" />
                            <p className="mt-3 text-sm text-zinc-400">
                                No executions yet. Open a workflow and click Run Now.
                            </p>
                        </div>
                    ) : (
                        <div className="mt-4 space-y-2.5">
                            {runs.map((run) => {
                                const isSelected =
                                    String(run.run_id) === String(selectedRunId);

                                return (
                                    <button
                                        key={run.run_id}
                                        type="button"
                                        onClick={() => setSelectedRunId(String(run.run_id))}
                                        className={`w-full cursor-pointer rounded-xl border p-3.5 text-left transition ${
                                            isSelected
                                                ? "border-blue-500 bg-blue-500/10"
                                                : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate text-sm font-semibold text-white">
                                                {run.workflow_name}
                                            </span>
                                            <span
                                                className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                                                    STATUS_BADGES[run.status] ||
                                                    STATUS_BADGES.queued
                                                }`}
                                            >
                                                {run.status}
                                            </span>
                                        </div>

                                        <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
                                            <span>
                                                Run #{run.run_id} · {run.step_count} steps
                                            </span>
                                            <span>
                                                {formatDuration(
                                                    run.started_at,
                                                    run.completed_at
                                                )}
                                            </span>
                                        </div>

                                        <p className="mt-1 text-[11px] text-zinc-500">
                                            {formatDateTime(run.created_at)}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 lg:col-span-7">
                    <h3 className="text-sm font-semibold text-white">
                        Execution Log Inspector
                    </h3>

                    {loadingLogs ? (
                        <p className="mt-4 text-sm text-zinc-400">
                            Loading step logs...
                        </p>
                    ) : !runDetails?.run ? (
                        <p className="mt-4 text-sm text-zinc-500">
                            Select a run on the left to inspect its step-by-step output.
                        </p>
                    ) : (
                        <div className="mt-4 space-y-5">
                            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <p className="text-base font-semibold text-white">
                                            {runDetails.run.workflow_name}{" "}
                                            <span className="text-xs font-normal text-zinc-500">
                                                (Run #{runDetails.run.run_id})
                                            </span>
                                        </p>
                                        <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                                            <Clock className="h-3.5 w-3.5" />
                                            Started{" "}
                                            {formatDateTime(runDetails.run.started_at)} ·
                                            Duration{" "}
                                            {formatDuration(
                                                runDetails.run.started_at,
                                                runDetails.run.completed_at
                                            )}
                                        </p>
                                    </div>
                                    <span
                                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                                            STATUS_BADGES[runDetails.run.status] ||
                                            STATUS_BADGES.queued
                                        }`}
                                    >
                                        {runDetails.run.status}
                                    </span>
                                </div>

                                <div className="mt-3">
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                                        Trigger Payload
                                    </p>
                                    <pre className="mt-1.5 max-h-36 overflow-auto rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 font-mono text-xs text-zinc-300">
                                        {JSON.stringify(
                                            runDetails.run.trigger_payload || {},
                                            null,
                                            2
                                        )}
                                    </pre>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                    Executed Steps ({(runDetails.logs || []).length})
                                </p>

                                {(runDetails.logs || []).map((log, index) => {
                                    const isFailed = log.status === "failed";
                                    const nodeName =
                                        log.output?.node_name || `Step ${index + 1}`;
                                    const subtype = log.output?.subtype || "node";

                                    return (
                                        <div
                                            key={log.log_id}
                                            className="rounded-xl border border-zinc-800 bg-zinc-950 p-4"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    {isFailed ? (
                                                        <AlertCircle className="h-4 w-4 text-red-400" />
                                                    ) : (
                                                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                                                    )}
                                                    <span className="text-sm font-semibold text-white">
                                                        {index + 1}. {nodeName}
                                                    </span>
                                                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] uppercase text-zinc-400">
                                                        {subtype.replace(/_/g, " ")}
                                                    </span>
                                                </div>

                                                <span className="text-[11px] text-zinc-500">
                                                    {formatDateTime(log.created_at)}
                                                </span>
                                            </div>

                                            {log.error_message && (
                                                <div className="mt-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-400">
                                                    {log.error_message}
                                                </div>
                                            )}

                                            {log.output?.result !== undefined && (
                                                <pre className="mt-2.5 max-h-48 overflow-auto rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 font-mono text-xs text-zinc-300">
                                                    {JSON.stringify(
                                                        log.output.result,
                                                        null,
                                                        2
                                                    )}
                                                </pre>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

export default ExecutionsPage;