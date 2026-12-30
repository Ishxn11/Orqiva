import crypto from "crypto";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import pool from "../config/db.js";
import { generateToken } from "../utils/jwt.js";
import { logAuditEvent } from "../utils/auditLogger.js";
import {
    checkAccountLockout,
    clearLoginFailures,
    recordFailedLogin
} from "../utils/loginLockout.js";
import {
    clearRefreshCookie,
    issueRefreshToken,
    readRefreshCookie,
    revokeAllUserRefreshTokens,
    revokeRefreshToken,
    rotateRefreshToken,
    setRefreshCookie
} from "../utils/refreshTokens.js";

const SALT_ROUNDS = 10;
const RESET_TOKEN_TTL_MINUTES = 15;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Precomputed dummy hash used when email is not found to equalize response time
const DUMMY_PASSWORD_HASH =
    "$2b$10$CwTycUXWue0Thq9StjUM0uJ8lK7vY1g9u7W7V3x0y8e7z5n2l3m4K";

async function sendPasswordResetEmail({ to, name, resetUrl }) {
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpFrom = process.env.SMTP_FROM || smtpUser || "Orqiva <noreply@orqiva.dev>";

    if (!smtpHost || !smtpUser || !smtpPass) {
        if (process.env.NODE_ENV !== "production") {
            console.log(`\n[DEV PASSWORD RESET] ${to} -> ${resetUrl}\n`);
        } else {
            console.warn("SMTP is not configured in production; password reset email was not sent.");
        }
        return;
    }

    const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass }
    });

    await transporter.sendMail({
        from: smtpFrom,
        to,
        subject: "Reset your Orqiva password",
        text: [
            `Hi ${name || "there"},`,
            "",
            "We received a request to reset your Orqiva password.",
            `Reset your password (expires in ${RESET_TOKEN_TTL_MINUTES} minutes):`,
            resetUrl,
            "",
            "If you didn't request this, you can safely ignore this email."
        ].join("\n")
    });
}

export async function registerUser(req, res) {
    try {
        const { name, email, password } = req.body || {};

        if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
            return res.status(400).json({
                message: "Name must be between 2 and 100 characters."
            });
        }

        if (
            typeof email !== "string" ||
            !EMAIL_REGEX.test(email.trim()) ||
            email.trim().length > 150
        ) {
            return res.status(400).json({
                message: "Please provide a valid email address (max 150 characters)."
            });
        }

        if (
            typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password must be between 8 and 72 bytes long."
            });
        }

        const cleanName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        const query = `
            INSERT INTO users (name, email, password_hash)
            VALUES ($1, $2, $3)
            RETURNING user_id, name, email, created_at
        `;

        const result = await pool.query(query, [
            cleanName,
            normalizedEmail,
            passwordHash
        ]);

        const newUser = result.rows[0];
        const token = generateToken(newUser);
        const refresh = await issueRefreshToken({ userId: newUser.user_id, req });
        setRefreshCookie(res, refresh.rawToken);

        return res.status(201).json({
            message: "User registered successfully!",
            token,
            user: newUser
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        console.error("Error in registerUser:", error);
        return res.status(500).json({
            message: "Internal server error while registering user."
        });
    }
}

export async function loginUser(req, res) {
    try {
        const { email, password } = req.body || {};

        if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Per-account brute-force lockout check
        const lockout = await checkAccountLockout(normalizedEmail);
        if (lockout.locked) {
            const minutes = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
            return res.status(429).json({
                message: `Too many failed login attempts. Try again in ${minutes} minute(s).`
            });
        }

        const query = `
            SELECT user_id, name, email, password_hash, created_at
            FROM users
            WHERE email = $1
        `;

        const result = await pool.query(query, [normalizedEmail]);
        const user = result.rows[0];

        // Always run bcrypt.compare to mitigate timing-based user enumeration
        const hashToCompare = user ? user.password_hash : DUMMY_PASSWORD_HASH;
        const isPasswordValid = await bcrypt.compare(password, hashToCompare);

        if (!user || !isPasswordValid) {
            await recordFailedLogin(normalizedEmail);
            await logAuditEvent({
                actorUserId: user?.user_id || null,
                action: "auth.login_failed",
                resourceType: "user",
                resourceId: user?.user_id || normalizedEmail,
                req,
                metadata: { email: normalizedEmail }
            });
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        await clearLoginFailures(normalizedEmail);

        const token = generateToken(user);
        const refresh = await issueRefreshToken({ userId: user.user_id, req });
        setRefreshCookie(res, refresh.rawToken);

        return res.status(200).json({
            message: "Login successful!",
            token,
            user: {
                user_id: user.user_id,
                name: user.name,
                email: user.email,
                created_at: user.created_at
            }
        });
    } catch (error) {
        console.error("Error in loginUser:", error);
        return res.status(500).json({
            message: "Internal server error while logging in."
        });
    }
}

export async function forgotPassword(req, res) {
    const genericMessage =
        "If an account exists for that email, a password reset link has been sent.";

    try {
        const normalizedEmail = String(req.body?.email || "").trim().toLowerCase();
        if (!normalizedEmail) {
            return res.status(200).json({ message: genericMessage });
        }

        const userResult = await pool.query(
            `SELECT user_id, name, email FROM users WHERE email = $1`,
            [normalizedEmail]
        );
        const user = userResult.rows[0];

        if (user) {
            const rawToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
            const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);
            const ipAddress = String(req.ip || "").slice(0, 64) || null;

            // Invalidate any prior unused reset tokens for this user
            await pool.query(
                `UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`,
                [user.user_id]
            );

            await pool.query(
                `
                    INSERT INTO password_reset_tokens (user_id, token_hash, ip_address, expires_at)
                    VALUES ($1, $2, $3, $4)
                `,
                [user.user_id, tokenHash, ipAddress, expiresAt]
            );

            const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
            const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;

            await sendPasswordResetEmail({
                to: user.email,
                name: user.name,
                resetUrl
            });

            await logAuditEvent({
                actorUserId: user.user_id,
                action: "auth.password_reset_requested",
                resourceType: "user",
                resourceId: user.user_id,
                req
            });
        }

        return res.status(200).json({ message: genericMessage });
    } catch (error) {
        console.error("Error in forgotPassword:", error);
        return res.status(500).json({
            message: "Unable to process password reset request right now."
        });
    }
}

export async function resetPassword(req, res) {
    const client = await pool.connect();
    try {
        const { token, newPassword } = req.body || {};

        if (
            typeof newPassword !== "string" ||
            newPassword.length < 8 ||
            Buffer.byteLength(newPassword, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "New password must be between 8 and 72 bytes long."
            });
        }

        const tokenHash = crypto
            .createHash("sha256")
            .update(String(token || "").trim().toLowerCase())
            .digest("hex");

        await client.query("BEGIN");

        const tokenResult = await client.query(
            `
                SELECT prt.reset_id, prt.user_id, prt.expires_at, prt.used_at, u.email
                FROM password_reset_tokens prt
                INNER JOIN users u ON u.user_id = prt.user_id
                WHERE prt.token_hash = $1
                FOR UPDATE OF prt
            `,
            [tokenHash]
        );

        const row = tokenResult.rows[0];
        if (!row || row.used_at || new Date(row.expires_at) <= new Date()) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                message: "Reset link is invalid or has expired. Please request a new one."
            });
        }

        const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

        await client.query(
            `UPDATE users SET password_hash = $1 WHERE user_id = $2`,
            [newHash, row.user_id]
        );

        await client.query(
            `UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`,
            [row.user_id]
        );

        await client.query("COMMIT");

        await revokeAllUserRefreshTokens(row.user_id);
        await clearLoginFailures(row.email);
        clearRefreshCookie(res);

        await logAuditEvent({
            actorUserId: row.user_id,
            action: "auth.password_reset_completed",
            resourceType: "user",
            resourceId: row.user_id,
            req
        });

        return res.status(200).json({
            message: "Password reset successfully. Please sign in with your new password."
        });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Error in resetPassword:", error);
        return res.status(500).json({
            message: "Internal server error while resetting password."
        });
    } finally {
        client.release();
    }
}

export async function refreshSession(req, res) {
    try {
        const rawToken = readRefreshCookie(req);
        const rotation = await rotateRefreshToken(rawToken, req);

        if (!rotation.ok) {
            clearRefreshCookie(res);

            if (rotation.reason === "reuse_detected") {
                await logAuditEvent({
                    actorUserId: rotation.userId || null,
                    action: "auth.refresh_reuse_detected",
                    resourceType: "session",
                    req,
                    metadata: { reason: "revoked_token_replayed" }
                });
            }

            return res.status(401).json({
                message: "Session expired or revoked. Please log in again."
            });
        }

        const userResult = await pool.query(
            `SELECT user_id, name, email, created_at FROM users WHERE user_id = $1`,
            [rotation.userId]
        );
        const user = userResult.rows[0];
        if (!user) {
            clearRefreshCookie(res);
            return res.status(401).json({ message: "Account not found." });
        }

        const token = generateToken(user);
        setRefreshCookie(res, rotation.rawToken);

        return res.status(200).json({
            token,
            user
        });
    } catch (error) {
        console.error("Error in refreshSession:", error);
        return res.status(500).json({
            message: "Internal server error while refreshing session."
        });
    }
}

export async function logoutUser(req, res) {
    try {
        const rawToken = readRefreshCookie(req);
        if (rawToken) {
            await revokeRefreshToken(rawToken);
        }
        clearRefreshCookie(res);

        return res.status(200).json({
            message: "Logged out successfully."
        });
    } catch (error) {
        console.error("Error in logoutUser:", error);
        return res.status(500).json({
            message: "Internal server error while logging out."
        });
    }
}

export async function logoutAllDevices(req, res) {
    try {
        const revokedSessions = await revokeAllUserRefreshTokens(req.user.user_id);
        clearRefreshCookie(res);

        await logAuditEvent({
            actorUserId: req.user.user_id,
            action: "auth.logout_all",
            resourceType: "session",
            resourceId: req.user.user_id,
            req,
            metadata: { revokedSessions }
        });

        return res.status(200).json({
            message: "Logged out of all devices.",
            revokedSessions
        });
    } catch (error) {
        console.error("Error in logoutAllDevices:", error);
        return res.status(500).json({
            message: "Internal server error while revoking sessions."
        });
    }
}

export async function getCurrentUser(req, res) {
    return res.status(200).json({
        user: req.user
    });
}

export async function updateProfile(req, res) {
    try {
        const { name } = req.body || {};

        if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
            return res.status(400).json({
                message: "Name must be between 2 and 100 characters."
            });
        }

        const result = await pool.query(
            `
                UPDATE users
                SET name = $1
                WHERE user_id = $2
                RETURNING user_id, name, email, created_at
            `,
            [name.trim(), req.user.user_id]
        );

        return res.status(200).json({
            message: "Profile updated successfully.",
            user: result.rows[0]
        });
    } catch (error) {
        console.error("Error in updateProfile:", error);
        return res.status(500).json({
            message: "Internal server error while updating profile."
        });
    }
}

export async function changePassword(req, res) {
    try {
        const { currentPassword, newPassword } = req.body || {};

        if (typeof currentPassword !== "string" || !currentPassword) {
            return res.status(400).json({
                message: "Current password is required."
            });
        }

        if (
            typeof newPassword !== "string" ||
            newPassword.length < 8 ||
            Buffer.byteLength(newPassword, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "New password must be between 8 and 72 bytes long."
            });
        }

        const userResult = await pool.query(
            `SELECT password_hash FROM users WHERE user_id = $1`,
            [req.user.user_id]
        );

        const user = userResult.rows[0];
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({
                message: "Current password is incorrect."
            });
        }

        const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
        await pool.query(
            `UPDATE users SET password_hash = $1 WHERE user_id = $2`,
            [newHash, req.user.user_id]
        );

        // Revoke all other active sessions and issue a fresh cookie for this device
        await revokeAllUserRefreshTokens(req.user.user_id);
        const freshRefresh = await issueRefreshToken({ userId: req.user.user_id, req });
        setRefreshCookie(res, freshRefresh.rawToken);

        return res.status(200).json({
            message: "Password updated and all other sessions revoked."
        });
    } catch (error) {
        console.error("Error in changePassword:", error);
        return res.status(500).json({
            message: "Internal server error while changing password."
        });
    }
}

export async function deleteAccount(req, res) {
    const client = await pool.connect();
    try {
        const userId = req.user.user_id;
        const { password } = req.body || {};

        if (!password || typeof password !== "string") {
            return res.status(400).json({
                message: "Current password is required to delete your account."
            });
        }

        const userResult = await client.query(
            `SELECT user_id, password_hash FROM users WHERE user_id = $1`,
            [userId]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ message: "User not found." });
        }

        const isMatch = await bcrypt.compare(
            password,
            userResult.rows[0].password_hash
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Incorrect password. Account deletion cancelled."
            });
        }

        await client.query("BEGIN");
        // Remove owned workspaces first (owner_id FK has no ON DELETE CASCADE)
        await client.query(`DELETE FROM workspaces WHERE owner_id = $1`, [userId]);
        await client.query(`DELETE FROM workspace_members WHERE user_id = $1`, [userId]);
        await client.query(`DELETE FROM users WHERE user_id = $1`, [userId]);
        await client.query("COMMIT");

        clearRefreshCookie(res);

        return res.status(200).json({
            message: "Account permanently deleted."
        });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Error in deleteAccount:", error);
        return res.status(500).json({
            message: "Internal server error while deleting account."
        });
    } finally {
        client.release();
    }
}
