import bcrypt from "bcrypt";
import pool from "../config/db.js";
import { generateToken } from "../utils/jwt.js";

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function registerUser(req, res) {
    try {
        const { name, email, password } = req.body || {};

        if (typeof name !== "string" || name.trim().length < 2) {
            return res.status(400).json({
                message: "Name must be at least 2 characters long."
            });
        }

        if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                message: "Please provide a valid email address."
            });
        }

        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters long."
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
            message: "User registered successfully.",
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

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password_hash);

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = generateToken(user);

        return res.status(200).json({
            message: "Login successful.",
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