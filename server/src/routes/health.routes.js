
import express from "express";
import pool from "../config/db.js";

const router = express.Router();

router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS server_time, current_database() AS database_name"
        );

        res.status(200).json({
            success: true,
            message: "Orqiva backend is running",
            database: result.rows[0].database_name,
            serverTime: result.rows[0].server_time
        });

    } catch (error) {
        console.error("Health check failed:", error.message);

        res.status(503).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

export default router;
