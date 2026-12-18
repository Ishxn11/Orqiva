import crypto from "crypto";
import pool from "../config/db.js";

export const REFRESH_COOKIE_NAME = "orqiva_refresh_token";
const REFRESH_TTL_DAYS = 7;
const REFRESH_TTL_MS = REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;

function getCookieOptions() {
    const isProd = process.env.NODE_ENV === "production";
    const configuredSameSite = (process.env.COOKIE_SAME_SITE || "lax").toLowerCase();
    const sameSite = ["lax", "strict", "none"].includes(configuredSameSite)
        ? configuredSameSite
        : "lax";

    return {
        httpOnly: true,
        secure: isProd || sameSite === "none",
        sameSite,
        path: "/api/auth"
    };
}

function hashToken(rawToken) {
    return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function generateOpaqueToken() {
    return crypto.randomBytes(48).toString("hex");
}

function extractIp(req) {
    const forwarded = req?.headers?.["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim().slice(0, 64);
    }
    return (req?.ip || req?.socket?.remoteAddress || "").slice(0, 64) || null;
}

export function readRefreshCookie(req) {
    const cookieHeader = req?.headers?.cookie;
    if (!cookieHeader) return null;

    for (const part of cookieHeader.split(";")) {
        const [rawKey, ...rest] = part.trim().split("=");
        if (rawKey === REFRESH_COOKIE_NAME) {
            try {
                return decodeURIComponent(rest.join("="));
            } catch {
                return null;
            }
        }
    }
    return null;
}

export function setRefreshCookie(res, rawToken) {
    res.cookie(REFRESH_COOKIE_NAME, rawToken, {
        ...getCookieOptions(),
        maxAge: REFRESH_TTL_MS
    });
}

export function clearRefreshCookie(res) {
    res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
}

export async function issueRefreshToken({ userId, req = null, familyId = null }) {
    const rawToken = generateOpaqueToken();
    const tokenHash = hashToken(rawToken);
    const resolvedFamilyId = familyId || crypto.randomUUID();
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    await pool.query(
        `
            INSERT INTO refresh_tokens (
                user_id,
                family_id,
                token_hash,
                user_agent,
                ip_address,
                expires_at
            )
            VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
            String(userId),
            resolvedFamilyId,
            tokenHash,
            req?.headers?.["user-agent"] || null,
            extractIp(req),
            expiresAt
        ]
    );

    return { rawToken, familyId: resolvedFamilyId, expiresAt };
}

/**
 * Rotates a refresh token atomically.
 * If an already-revoked token is presented (reuse attack), revokes the entire family.
 */
export async function rotateRefreshToken(rawToken, req = null) {
    if (!rawToken) {
        return { ok: false, reason: "missing" };
    }

    const tokenHash = hashToken(rawToken);
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const existingRes = await client.query(
            `
                SELECT token_id, user_id, family_id, expires_at, revoked_at
                FROM refresh_tokens
                WHERE token_hash = $1
                FOR UPDATE
            `,
            [tokenHash]
        );

        const record = existingRes.rows[0];
        if (!record) {
            await client.query("COMMIT");
            return { ok: false, reason: "invalid" };
        }

        // Reuse detection: token was already rotated/revoked -> compromise suspected
        if (record.revoked_at) {
            await client.query(
                `
                    UPDATE refresh_tokens
                    SET revoked_at = NOW()
                    WHERE family_id = $1 AND revoked_at IS NULL
                `,
                [record.family_id]
            );
            await client.query("COMMIT");
            return { ok: false, reason: "reuse_detected", userId: record.user_id };
        }

        if (new Date(record.expires_at).getTime() <= Date.now()) {
            await client.query(
                `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_id = $1`,
                [record.token_id]
            );
            await client.query("COMMIT");
            return { ok: false, reason: "expired" };
        }

        // Revoke current token and issue a fresh token in the same family
        await client.query(
            `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_id = $1`,
            [record.token_id]
        );

        const nextRawToken = generateOpaqueToken();
        const nextHash = hashToken(nextRawToken);
        const nextExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

        await client.query(
            `
                INSERT INTO refresh_tokens (
                    user_id,
                    family_id,
                    token_hash,
                    user_agent,
                    ip_address,
                    expires_at
                )
                VALUES ($1, $2, $3, $4, $5, $6)
            `,
            [
                String(record.user_id),
                record.family_id,
                nextHash,
                req?.headers?.["user-agent"] || null,
                extractIp(req),
                nextExpiresAt
            ]
        );

        await client.query("COMMIT");

        return {
            ok: true,
            userId: record.user_id,
            rawToken: nextRawToken,
            familyId: record.family_id
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

export async function revokeRefreshToken(rawToken) {
    if (!rawToken) return;
    await pool.query(
        `
            UPDATE refresh_tokens
            SET revoked_at = NOW()
            WHERE token_hash = $1 AND revoked_at IS NULL
        `,
        [hashToken(rawToken)]
    );
}

export async function revokeAllUserRefreshTokens(userId) {
    const result = await pool.query(
        `
            UPDATE refresh_tokens
            SET revoked_at = NOW()
            WHERE user_id = $1 AND revoked_at IS NULL
        `,
        [String(userId)]
    );
    return result.rowCount || 0;
}
