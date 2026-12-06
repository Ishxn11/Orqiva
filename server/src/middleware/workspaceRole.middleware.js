import pool from "../config/db.js";
import { isValidBigIntId } from "../utils/validators.js";

export function requireWorkspaceRole(allowedRoles) {
    return async function checkWorkspaceRole(req, res, next) {
        try {
            const { workspaceId } = req.params;

            // Reject non-numeric IDs (22P02) and BIGINT overflows (22003)
            if (!isValidBigIntId(workspaceId)) {
                return res.status(400).json({
                    message: "Invalid workspace ID."
                });
            }

            const query = `
                SELECT membership_id, workspace_id, user_id, role
                FROM workspace_members
                WHERE workspace_id = $1 AND user_id = $2
            `;

            const result = await pool.query(query, [
                workspaceId,
                req.user.user_id
            ]);

            const membership = result.rows[0];

            if (!membership) {
                return res.status(403).json({
                    message: "You do not have access to this workspace."
                });
            }

            if (!allowedRoles.includes(membership.role)) {
                return res.status(403).json({
                    message: "You do not have permission to perform this action."
                });
            }

            req.workspaceMembership = membership;
            return next();
        } catch (error) {
            console.error("Error in requireWorkspaceRole:", error);
            return res.status(500).json({
                message: "Internal server error while checking workspace permissions."
            });
        }
    };
}