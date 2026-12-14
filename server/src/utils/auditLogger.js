import pool from "../config/db.js";

function extractClientIp(req) {
    if (!req) return null;
    const forwarded = req.headers?.["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim().slice(0, 64);
    }
    return (req.ip || req.socket?.remoteAddress || "").slice(0, 64) || null;
}

export async function logAuditEvent({
    workspaceId = null,
    actorUserId = null,
    action,
    resourceType,
    resourceId = null,
    req = null,
    metadata = {}
}) {
    if (!action || !resourceType) return;

    try {
        const ipAddress = extractClientIp(req);
        const userAgent = req?.headers?.["user-agent"] || null;

        await pool.query(
            `
                INSERT INTO audit_logs (
                    workspace_id,
                    actor_user_id,
                    action,
                    resource_type,
                    resource_id,
                    ip_address,
                    user_agent,
                    metadata
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
            `,
            [
                workspaceId ? String(workspaceId) : null,
                actorUserId ? String(actorUserId) : null,
                String(action).slice(0, 80),
                String(resourceType).slice(0, 50),
                resourceId !== null && resourceId !== undefined ? String(resourceId).slice(0, 100) : null,
                ipAddress,
                userAgent,
                JSON.stringify(metadata || {})
            ]
        );
    } catch (error) {
        console.error("[AuditLogger] Failed to write audit log:", error.message);
    }
}