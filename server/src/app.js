import crypto from "crypto";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

import healthRoutes from "./routes/health.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import authRoutes from "./routes/auth.routes.js";
import workspaceRoutes from "./routes/workspace.routes.js";
import workflowRoutes from "./routes/workflow.routes.js";
import runRoutes from "./routes/run.routes.js";
import webhookRoutes from "./routes/webhook.routes.js";
import integrationRoutes from "./routes/integration.routes.js";
import auditRoutes from "./routes/audit.routes.js";
import { requireAuth } from "./middleware/auth.middleware.js";
import { httpMetricsMiddleware, metricsHandler } from "./config/metrics.js";
import {
    bullBoardAuthMiddleware,
    createBullBoardRouter
} from "./config/bullBoard.js";

const app = express();

function safeEqual(a, b) {
    const bufA = Buffer.from(String(a || ""), "utf8");
    const bufB = Buffer.from(String(b || ""), "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

app.disable("x-powered-by");
app.use(helmet());
app.use(httpMetricsMiddleware);

app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        credentials: true,
        methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "X-Orqiva-Signature",
            "X-Orqiva-Timestamp"
        ]
    })
);

app.use(
    express.json({
        limit: "100kb",
        verify: (req, _res, buf) => {
            req.rawBody = buf.toString("utf8");
        }
    })
);

const isTestEnv = process.env.NODE_ENV === "test";
const isProdEnv = process.env.NODE_ENV === "production";

const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    skip: (req) => isTestEnv || req.path === "/runs/stream",
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many API requests. Please slow down." }
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    skip: () => isTestEnv,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many authentication requests. Please try again later." }
});

const webhookLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    skip: () => isTestEnv,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Webhook rate limit exceeded." }
});

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Orqiva API"
    });
});

// Prometheus metrics endpoint (fails closed in production when METRICS_TOKEN is unset)
app.get("/metrics", (req, res, next) => {
    const token = process.env.METRICS_TOKEN;

    if (isProdEnv && !token) {
        return res.status(403).send("Metrics disabled in production until METRICS_TOKEN is configured.");
    }

    if (token && !safeEqual(req.headers.authorization || "", `Bearer ${token}`)) {
        return res.status(401).send("Unauthorized");
    }

    return metricsHandler(req, res, next);
});

// Bull Board queue inspector UI
const bullBoardRouter = createBullBoardRouter();
if (bullBoardRouter) {
    app.use("/admin/queues", bullBoardAuthMiddleware, bullBoardRouter);
}

app.use("/api", apiLimiter);
app.use("/api/health", healthRoutes);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/refresh", authLimiter);
app.use("/api/auth/password", authLimiter);
app.use("/api/auth/account", authLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", requireAuth, dashboardRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/workflows", workflowRoutes);
app.use("/api/runs", runRoutes);
app.use("/api/webhooks", webhookLimiter, webhookRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/audit-logs", auditRoutes);

app.use((req, res) => {
    res.status(404).json({
        message: "Route not found."
    });
});

app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            message: "Invalid JSON payload."
        });
    }

    console.error("Unhandled server error:", err);
    return res.status(500).json({
        message: "Internal server error."
    });
});

export default app;
