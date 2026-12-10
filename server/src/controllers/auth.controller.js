import bcrypt from "bcrypt";
import pool from "../config/db.js";
import { generateToken } from "../utils/jwt.js";

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Precomputed dummy hash used when email is not found to equalize response time
const DUMMY_PASSWORD_HASH =
    "$2b$10$CwTycUXWue0Thq9StjUM0uJ8lK7vY1g9u7W7V3x0y8e7z5n2l3m4K";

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
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = generateToken(user);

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

        return res.status(200).json({
            message: "Password updated successfully."
        });
    } catch (error) {
        console.error("Error in changePassword:", error);
        return res.status(500).json({
            message: "Internal server error while changing password."
        });
    }
}