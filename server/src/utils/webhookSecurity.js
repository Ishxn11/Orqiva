import crypto from "crypto";
import Redis from "ioredis";

const REPLAY_WINDOW_SECONDS = 300; // 5 minutes
let replayRedis = null;
const testReplayCache = new Map();

function getReplayRedis() {
    if (!replayRedis) {
        replayRedis = process.env.REDIS_URL
            ? new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1 })
            : new Redis({
                  host: process.env.REDIS_HOST || "127.0.0.1",
                  port: Number(process.env.REDIS_PORT || 6379),
                  password: process.env.REDIS_PASSWORD || undefined,
                  maxRetriesPerRequest: 1
              });

        replayRedis.on("error", (err) => {
            console.error("[WebhookSecurity] Redis error:", err.message);
        });
    }
    return replayRedis;
}

export function signWebhookPayload(secret, rawBody, timestamp = Math.floor(Date.now() / 1000)) {
    const signedContent = `${timestamp}.${rawBody}`;
    const digest = crypto
        .createHmac("sha256", String(secret))
        .update(signedContent, "utf8")
        .digest("hex");

    return {
        timestamp: String(timestamp),
        signature: `v1=${digest}`
    };
}

export function verifyWebhookSignature({ secret, timestamp, signature, rawBody }) {
    if (!timestamp || !signature) {
        return {
            ok: false,
            error: "Missing X-Orqiva-Timestamp or X-Orqiva-Signature header."
        };
    }

    const tsNum = Number(timestamp);
    if (!Number.isFinite(tsNum)) {
        return { ok: false, error: "Invalid X-Orqiva-Timestamp header." };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - tsNum) > REPLAY_WINDOW_SECONDS) {
        return {
            ok: false,
            error: "Webhook timestamp is outside the 5-minute tolerance window."
        };
    }

    const { signature: expected } = signWebhookPayload(secret, rawBody, tsNum);

    const expectedBuf = Buffer.from(expected, "utf8");
    const providedBuf = Buffer.from(String(signature).trim(), "utf8");

    if (
        expectedBuf.length !== providedBuf.length ||
        !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
        return { ok: false, error: "Invalid webhook HMAC signature." };
    }

    return { ok: true };
}

/**
 * Atomic replay check: records the signature for 5 minutes and rejects duplicates.
 */
export async function checkWebhookReplay(workflowId, signature) {
    const key = `orqiva:webhook:replay:${workflowId}:${signature}`;

    if (process.env.NODE_ENV === "test") {
        const now = Date.now();
        const expiresAt = testReplayCache.get(key);
        if (expiresAt && expiresAt > now) {
            return { replayed: true };
        }
        testReplayCache.set(key, now + REPLAY_WINDOW_SECONDS * 1000);
        return { replayed: false };
    }

    try {
        const result = await getReplayRedis().set(
            key,
            "1",
            "EX",
            REPLAY_WINDOW_SECONDS,
            "NX"
        );
        return { replayed: result !== "OK" };
    } catch (err) {
        console.error("[WebhookSecurity] Replay check failed:", err.message);
        return { replayed: false };
    }
}