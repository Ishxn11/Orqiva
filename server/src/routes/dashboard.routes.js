import express from "express";
import pool from "../config/db.js";

const router = express.Router();

router.get("/stats", async (req, res) => {
    try {
        const userId = req.user.user_id;

        const query = `
            SELECT
                COUNT(DISTINCT w.workflow_id)::int AS total_workflows,
                COUNT(DISTINCT w.workflow_id) FILTER (WHERE w.is_active = TRUE)::int AS active_workflows,
                COUNT(DISTINCT wr.run_id)::int AS total_runs,
                COUNT(DISTINCT wr.run_id) FILTER (WHERE wr.status = 'completed')::int AS successful_runs,
                COUNT(DISTINCT wr.run_id) FILTER (WHERE wr.status = 'failed')::int AS failed_runs
            FROM workspace_members wm
            LEFT JOIN workflows w
                ON w.workspace_id = wm.workspace_id
            LEFT JOIN workflow_runs wr
                ON wr.workflow_id = w.workflow_id
            WHERE wm.user_id = $1
        `;

        const result = await pool.query(query, [userId]);

        return res.json({
            success: true,
            stats: result.rows[0]
        });
    } catch (error) {
        console.error("Dashboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load dashboard statistics"
        });
    }
});

export default router;