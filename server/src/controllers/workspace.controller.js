import pool from "../config/db.js";
import { isValidBigIntId } from "../utils/validators.js";

const ASSIGNABLE_ROLES = ["admin", "member"];

export async function createWorkspace(req, res) {
    const { workspace_name } = req.body || {};

    if (
        typeof workspace_name !== "string" ||
        workspace_name.trim().length < 2 ||
        workspace_name.trim().length > 150
    ) {
        return res.status(400).json({
            message: "Workspace name must be between 2 and 150 characters."
        });
    }

    const cleanName = workspace_name.trim();
    const userId = req.user.user_id;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const workspaceResult = await client.query(
            `
                INSERT INTO workspaces (owner_id, workspace_name)
                VALUES ($1, $2)
                RETURNING workspace_id, owner_id, workspace_name, created_at
            `,
            [userId, cleanName]
        );

        const workspace = workspaceResult.rows[0];

        await client.query(
            `
                INSERT INTO workspace_members (workspace_id, user_id, role)
                VALUES ($1, $2, $3)
            `,
            [workspace.workspace_id, userId, "owner"]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            message: "Workspace created successfully.",
            workspace: {
                ...workspace,
                role: "owner",
                member_count: 1
            }
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error in createWorkspace:", error);
        return res.status(500).json({
            message: "Internal server error while creating workspace."
        });
    } finally {
        client.release();
    }
}

export async function listWorkspaces(req, res) {
    try {
        const userId = req.user.user_id;

        const query = `
            SELECT
                w.workspace_id,
                w.workspace_name,
                w.owner_id,
                w.created_at,
                wm.role,
                (
                    SELECT COUNT(*)::int
                    FROM workspace_members wm_count
                    WHERE wm_count.workspace_id = w.workspace_id
                ) AS member_count
            FROM workspaces w
            INNER JOIN workspace_members wm
                ON wm.workspace_id = w.workspace_id
            WHERE wm.user_id = $1
            ORDER BY w.created_at DESC
        `;

        const result = await pool.query(query, [userId]);

        return res.status(200).json({
            workspaces: result.rows
        });
    } catch (error) {
        console.error("Error in listWorkspaces:", error);
        return res.status(500).json({
            message: "Internal server error while fetching workspaces."
        });
    }
}

export async function listWorkspaceMembers(req, res) {
    try {
        const { workspaceId } = req.params;

        const query = `
            SELECT
                wm.membership_id,
                u.user_id,
                u.name,
                u.email,
                wm.role
            FROM workspace_members wm
            INNER JOIN users u
                ON u.user_id = wm.user_id
            WHERE wm.workspace_id = $1
            ORDER BY
                CASE wm.role
                    WHEN 'owner' THEN 1
                    WHEN 'admin' THEN 2
                    ELSE 3
                END,
                u.name ASC
        `;

        const result = await pool.query(query, [workspaceId]);

        return res.status(200).json({
            members: result.rows
        });
    } catch (error) {
        console.error("Error in listWorkspaceMembers:", error);
        return res.status(500).json({
            message: "Internal server error while fetching workspace members."
        });
    }
}

export async function addWorkspaceMember(req, res) {
    try {
        const { workspaceId } = req.params;
        const { email, role = "member" } = req.body || {};

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                message: "Member email is required."
            });
        }

        if (!ASSIGNABLE_ROLES.includes(role)) {
            return res.status(400).json({
                message: "Role must be either 'admin' or 'member'."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const userResult = await pool.query(
            `
                SELECT user_id, name, email
                FROM users
                WHERE email = $1
            `,
            [normalizedEmail]
        );

        const targetUser = userResult.rows[0];

        if (!targetUser) {
            return res.status(404).json({
                message: "No registered user found with that email."
            });
        }

        const insertResult = await pool.query(
            `
                INSERT INTO workspace_members (workspace_id, user_id, role)
                VALUES ($1, $2, $3)
                RETURNING membership_id, workspace_id, user_id, role
            `,
            [workspaceId, targetUser.user_id, role]
        );

        const membership = insertResult.rows[0];

        return res.status(201).json({
            message: "Member added to workspace.",
            member: {
                membership_id: membership.membership_id,
                user_id: targetUser.user_id,
                name: targetUser.name,
                email: targetUser.email,
                role: membership.role
            }
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "This user is already a member of the workspace."
            });
        }

        console.error("Error in addWorkspaceMember:", error);
        return res.status(500).json({
            message: "Internal server error while adding workspace member."
        });
    }
}

export async function updateMemberRole(req, res) {
    try {
        const { workspaceId, userId } = req.params;
        const { role } = req.body || {};

        if (!isValidBigIntId(userId)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        if (!ASSIGNABLE_ROLES.includes(role)) {
            return res.status(400).json({
                message: "Role must be either 'admin' or 'member'."
            });
        }

        const result = await pool.query(
            `
                UPDATE workspace_members
                SET role = $1
                WHERE workspace_id = $2
                  AND user_id = $3
                  AND role <> 'owner'
                RETURNING membership_id, workspace_id, user_id, role
            `,
            [role, workspaceId, userId]
        );

        const updated = result.rows[0];

        if (!updated) {
            return res.status(404).json({
                message: "Member not found, or you cannot change the workspace owner's role."
            });
        }

        return res.status(200).json({
            message: "Member role updated successfully.",
            membership: updated
        });
    } catch (error) {
        console.error("Error in updateMemberRole:", error);
        return res.status(500).json({
            message: "Internal server error while updating member role."
        });
    }
}

export async function removeWorkspaceMember(req, res) {
    try {
        const { workspaceId, userId } = req.params;

        if (!isValidBigIntId(userId)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const targetResult = await pool.query(
            `
                SELECT membership_id, role
                FROM workspace_members
                WHERE workspace_id = $1 AND user_id = $2
            `,
            [workspaceId, userId]
        );

        const target = targetResult.rows[0];

        if (!target) {
            return res.status(404).json({
                message: "Member not found in this workspace."
            });
        }

        if (target.role === "owner") {
            return res.status(400).json({
                message: "The workspace owner cannot be removed."
            });
        }

        if (req.workspaceMembership.role === "admin" && target.role === "admin") {
            return res.status(403).json({
                message: "Only the workspace owner can remove another admin."
            });
        }

        await pool.query(
            `
                DELETE FROM workspace_members
                WHERE workspace_id = $1 AND user_id = $2
            `,
            [workspaceId, userId]
        );

        return res.status(200).json({
            message: "Member removed from workspace."
        });
    } catch (error) {
        console.error("Error in removeWorkspaceMember:", error);
        return res.status(500).json({
            message: "Internal server error while removing workspace member."
        });
    }
}

export async function renameWorkspace(req, res) {
    try {
        const { workspaceId } = req.params;
        const { workspace_name } = req.body || {};

        if (
            typeof workspace_name !== "string" ||
            workspace_name.trim().length < 2 ||
            workspace_name.trim().length > 150
        ) {
            return res.status(400).json({
                message: "Workspace name must be between 2 and 150 characters."
            });
        }

        const result = await pool.query(
            `
                UPDATE workspaces
                SET workspace_name = $1
                WHERE workspace_id = $2
                RETURNING workspace_id, owner_id, workspace_name, created_at
            `,
            [workspace_name.trim(), workspaceId]
        );

        return res.status(200).json({
            message: "Workspace renamed successfully.",
            workspace: result.rows[0]
        });
    } catch (error) {
        console.error("Error in renameWorkspace:", error);
        return res.status(500).json({
            message: "Internal server error while renaming workspace."
        });
    }
}

export async function deleteWorkspace(req, res) {
    const { workspaceId } = req.params;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Detach execution_logs.node_id and remove workflow_edges first to avoid 23503 FK conflicts
        await client.query(
            `
                UPDATE execution_logs
                SET node_id = NULL
                WHERE node_id IN (
                    SELECT wn.node_id
                    FROM workflow_nodes wn
                    INNER JOIN workflows w ON w.workflow_id = wn.workflow_id
                    WHERE w.workspace_id = $1
                )
            `,
            [workspaceId]
        );

        await client.query(
            `
                DELETE FROM workflow_edges
                WHERE workflow_id IN (
                    SELECT workflow_id FROM workflows WHERE workspace_id = $1
                )
            `,
            [workspaceId]
        );

        await client.query(
            `DELETE FROM workspaces WHERE workspace_id = $1`,
            [workspaceId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Workspace deleted successfully."
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error in deleteWorkspace:", error);
        return res.status(500).json({
            message: "Internal server error while deleting workspace."
        });
    } finally {
        client.release();
    }
}