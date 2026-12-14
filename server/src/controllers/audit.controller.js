import pool from "../config/db.js";
import { isValidBigIntId } from "../utils/validators.js";

export async function listAuditLogs(req, res) {
    try {
        const { workspaceId, action, limit } = req.query;
        const userId = req.user?.user_id ?? req.user?.userId;

        if (!isValidBigIntId(workspaceId)) {
            return res.status(400).json({
                message: "A valid workspaceId query parameter is required."
            });
        }

        const memberCheck = await pool.query(
            `SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2`,
            [workspaceId, userId]
        );

        const role = memberCheck.rows[0]?.role;
        if (!role) {
            return res.status(403).json({
                message: "You do not have access to this workspace."
            });
        }

        if (!["owner", "admin"].includes(role)) {
            return res.status(403).json({
                message: "Only workspace owners and admins can view audit logs."
            });
        }

        const parsedLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
        const params = [workspaceId];
        let whereClause = "a.workspace_id = $1";

        if (action && typeof action === "string" && action.trim()) {
            params.push(action.trim());
            whereClause += ` AND a.action = $${params.length}`;
        }

        params.push(parsedLimit);

        const result = await pool.query(
            `
                SELECT
                    a.audit_id,
                    a.workspace_id,
                    a.actor_user_id,
                    u.name AS actor_name,
                    u.email AS actor_email,
                    a.action,
                    a.resource_type,
                    a.resource_id,
                    a.ip_address,
                    a.metadata,
                    a.created_at
                FROM audit_logs a
                LEFT JOIN users u ON u.user_id = a.actor_user_id
                WHERE ${whereClause}
                ORDER BY a.created_at DESC
                LIMIT $${params.length}
            `,
            params
        );

        return res.status(200).json({
            logs: result.rows,
            workspaceRole: role
        });
    } catch (error) {
        console.error("Error in listAuditLogs:", error);
        return res.status(500).json({
            message: "Internal server error while fetching audit logs."
        });
    }
}