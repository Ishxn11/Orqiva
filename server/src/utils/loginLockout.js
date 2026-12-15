import crypto from "crypto";
import Redis from "ioredis";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 15 * 60; // 15 minutes

let lockoutRedis = null;
const testFailureStore = new Map();

function getLockoutRedis() {
    if (!lockoutRedis) {
        lockoutRedis = process.env.REDIS_URL
            ? new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1 })
            : new Redis({
                  host: process.env.REDIS_HOST || "127.0.0.1",
                  port: Number(process.env.REDIS_PORT || 6379),
                  password: process.env.REDIS_PASSWORD || undefined,
                  maxRetriesPerRequest: 1
              });

        lockoutRedis.on("error", (err) => {
            console.error("[LoginLockout] Redis error:", err.message);
        });
    }
    return lockoutRedis;
}

function getEmailKey(email) {
    const hash = crypto
        .createHash("sha256")
        .update(String(email || "").trim().toLowerCase())
        .digest("hex");
    return `orqiva:login_fail:${hash}`;
}

export async function checkAccountLockout(email) {
    const key = getEmailKey(email);

    if (process.env.NODE_ENV === "test") {
        const entry = testFailureStore.get(key);
        if (!entry || entry.expiresAt <= Date.now()) {
            testFailureStore.delete(key);
            return { locked: false, retryAfterSeconds: 0 };
        }
        if (entry.count >= MAX_FAILED_ATTEMPTS) {
            return {
                locked: true,
                retryAfterSeconds: Math.ceil((entry.expiresAt - Date.now()) / 1000)
            };
        }
        return { locked: false, retryAfterSeconds: 0 };
    }

    try {
        const redis = getLockoutRedis();
        const rawCount = await redis.get(key);
        const count = Number(rawCount || 0);
        if (count >= MAX_FAILED_ATTEMPTS) {
            const ttl = await redis.ttl(key);
            return { locked: true, retryAfterSeconds: Math.max(ttl, 60) };
        }
        return { locked: false, retryAfterSeconds: 0 };
    } catch {
        return { locked: false, retryAfterSeconds: 0 };
    }
}

export async function recordFailedLogin(email) {
    const key = getEmailKey(email);

    if (process.env.NODE_ENV === "test") {
        const now = Date.now();
        const current = testFailureStore.get(key);
        const nextCount =
            current && current.expiresAt > now ? current.count + 1 : 1;
        testFailureStore.set(key, {
            count: nextCount,
            expiresAt: now + LOCKOUT_SECONDS * 1000
        });
        return nextCount;
    }

    try {
        const redis = getLockoutRedis();
        const count = await redis.incr(key);
        if (count === 1) {
            await redis.expire(key, LOCKOUT_SECONDS);
        }
        return count;
    } catch {
        return 0;
    }
}

export async function clearLoginFailures(email) {
    const key = getEmailKey(email);

    if (process.env.NODE_ENV === "test") {
        testFailureStore.delete(key);
        return;
    }

    try {
        await getLockoutRedis().del(key);
    } catch {
        // Ignore transient Redis cleanup errors
    }
}