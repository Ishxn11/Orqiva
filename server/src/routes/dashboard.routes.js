
import express from "express";
import pool from "../config/db.js";

const router = express.Router();

router.get("/stats", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                (SELECT COUNT(*) FROM workflows)::int
                    AS total_workflows,

                (SELECT COUNT(*) FROM workflows
                 WHERE is_active = TRUE)::int
                    AS active_workflows,

                (SELECT COUNT(*) FROM workflow_runs)::int
                    AS total_runs,

                (SELECT COUNT(*) FROM workflow_runs
                 WHERE status = 'completed')::int
                    AS successful_runs,

                (SELECT COUNT(*) FROM workflow_runs
                 WHERE status = 'failed')::int
                    AS failed_runs
        `);

        res.json({
            success: true,
            stats: result.rows[0]
        });

    } catch (error) {
        console.error("Dashboard error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load dashboard statistics"
        });
    }
});

export default router;
