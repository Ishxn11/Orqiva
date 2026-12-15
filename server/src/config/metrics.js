import client from "prom-client";

export const register = new client.Registry();

// Collect CPU, memory, event-loop lag, and GC metrics outside of tests
if (process.env.NODE_ENV !== "test") {
    client.collectDefaultMetrics({
        register,
        prefix: "orqiva_"
    });
}

export const httpRequestsTotal = new client.Counter({
    name: "orqiva_http_requests_total",
    help: "Total number of HTTP requests handled by Orqiva API",
    labelNames: ["method", "route", "status_code"],
    registers: [register]
});

export const httpRequestDurationSeconds = new client.Histogram({
    name: "orqiva_http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route", "status_code"],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [register]
});

export const workflowRunsTotal = new client.Counter({
    name: "orqiva_workflow_runs_total",
    help: "Total workflow executions by final status",
    labelNames: ["status"],
    registers: [register]
});

export const workflowRunDurationSeconds = new client.Histogram({
    name: "orqiva_workflow_run_duration_seconds",
    help: "Workflow execution duration in seconds",
    labelNames: ["status"],
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
    registers: [register]
});

export function httpMetricsMiddleware(req, res, next) {
    if (req.path === "/metrics") return next();

    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
        const route = req.route?.path
            ? `${req.baseUrl || ""}${req.route.path}`
            : req.path || "unknown";
        const labels = {
            method: req.method,
            route,
            status_code: String(res.statusCode)
        };

        httpRequestsTotal.inc(labels);
        httpRequestDurationSeconds.observe(labels, durationSec);
    });

    next();
}

export async function metricsHandler(_req, res) {
    res.set("Content-Type", register.contentType);
    res.end(await register.metrics());
}