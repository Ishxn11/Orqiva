import crypto from "crypto";
import { Queue } from "bullmq";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";

function safeEqual(a, b) {
    const bufA = Buffer.from(String(a || ""), "utf8");
    const bufB = Buffer.from(String(b || ""), "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

export function bullBoardAuthMiddleware(req, res, next) {
    const expectedUser = process.env.BULL_BOARD_USER;
    const expectedPass = process.env.BULL_BOARD_PASS;

    // In local dev without credentials set, allow localhost access
    if (process.env.NODE_ENV !== "production" && !expectedUser && !expectedPass) {
        return next();
    }

    if (!expectedUser || !expectedPass) {
        return res.status(403).json({
            message: "Bull Board is disabled in production until BULL_BOARD_USER and BULL_BOARD_PASS are configured."
        });
    }

    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Basic ")) {
        res.set("WWW-Authenticate", 'Basic realm="Orqiva Queue Admin"');
        return res.status(401).send("Authentication required.");
    }

    const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf8");
    const separatorIndex = decoded.indexOf(":");
    const user = separatorIndex === -1 ? decoded : decoded.slice(0, separatorIndex);
    const pass = separatorIndex === -1 ? "" : decoded.slice(separatorIndex + 1);

    if (!safeEqual(user, expectedUser) || !safeEqual(pass, expectedPass)) {
        res.set("WWW-Authenticate", 'Basic realm="Orqiva Queue Admin"');
        return res.status(401).send("Invalid credentials.");
    }

    return next();
}

export function createBullBoardRouter() {
    if (process.env.NODE_ENV === "test") {
        return null;
    }

    const connection = process.env.REDIS_URL
        ? { url: process.env.REDIS_URL, maxRetriesPerRequest: null }
        : {
              host: process.env.REDIS_HOST || "127.0.0.1",
              port: Number(process.env.REDIS_PORT || 6379),
              password: process.env.REDIS_PASSWORD || undefined,
              maxRetriesPerRequest: null
          };

    const workflowQueue = new Queue("orqiva-workflow-runs", { connection });

    const serverAdapter = new ExpressAdapter();
    serverAdapter.setBasePath("/admin/queues");

    createBullBoard({
        queues: [new BullMQAdapter(workflowQueue)],
        serverAdapter
    });

    return serverAdapter.getRouter();
}
