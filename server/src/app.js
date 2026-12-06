
import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";

const app = express();

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Orqiva API"
    });
});

app.use("/api/health", healthRoutes);
app.use("/api/dashboard", dashboardRoutes);

export default app;
