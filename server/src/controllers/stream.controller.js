import pool from "../config/db.js";
import { subscribeWorkspaceRuns } from "../config/pubsub.js";
import { isValidBigIntId } from "../utils/validators.js";

export async function streamWorkspaceRuns(req, res) {
  const { workspaceId } = req.query;
 const userId = req.user?.user_id ?? req.user?.userId ?? req.user?.id;
  if (!isValidBigIntId(workspaceId)) {
    return res.status(400).json({ error: "A valid workspaceId query parameter is required." });
  }

  try {
    // Verify multi-tenant membership before opening the stream
    const membership = await pool.query(
      `SELECT role
       FROM workspace_members
       WHERE workspace_id = $1 AND user_id = $2`,
      [workspaceId, userId]
    );

    if (membership.rows.length === 0) {
      return res.status(403).json({ error: "You do not have access to this workspace." });
    }

    // Standard SSE headers (X-Accel-Buffering disables Nginx/Render response buffering)
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const sendEvent = (eventName, data) => {
      if (res.writableEnded) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    // Confirm stream connection immediately
    sendEvent("connected", {
      workspaceId: String(workspaceId),
      connectedAt: new Date().toISOString(),
    });

    const unsubscribe = await subscribeWorkspaceRuns(workspaceId, (payload) => {
      sendEvent("run_update", payload);
    });

    // Keep-alive comment every 25s to prevent idle timeouts
    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(": ping\n\n");
      }
    }, 25_000);

    let cleanedUp = false;
    const cleanup = async () => {
      if (cleanedUp) return;
      cleanedUp = true;
      clearInterval(heartbeat);
      await unsubscribe();
    };

    req.on("close", cleanup);
    res.on("close", cleanup);
  } catch (err) {
    console.error("[SSE] Failed to open run stream:", err);
    if (!res.headersSent) {
      return res.status(500).json({ error: "Failed to initialize live execution stream." });
    }
    res.end();
  }
}