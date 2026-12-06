import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import authRoutes from "./routes/auth.routes.js";
import workspaceRoutes from "./routes/workspace.routes.js";
import { requireAuth } from "./middleware/auth.middleware.js";

const app = express();

app.disable("x-powered-by");

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Orqiva API"
    });
});

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", requireAuth, dashboardRoutes);
app.use("/api/workspaces", workspaceRoutes);

// 404 JSON fallback for unknown routes
app.use((req, res) => {
    res.status(404).json({
        message: "Route not found."
    });
});

// Centralized error handler (catches malformed JSON and unexpected errors)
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