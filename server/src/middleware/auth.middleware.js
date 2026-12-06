import pool from "../config/db.js";
import { verifyToken } from "../utils/jwt.js";

export async function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        // 1. Expect header format: "Bearer <token>"
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Authorization token is missing."
            });
        }

        const token = authHeader.slice(7).trim();

        if (!token) {
            return res.status(401).json({
                message: "Authorization token is missing."
            });
        }

        // 2. Verify JWT signature and expiration
        const payload = verifyToken(token);

        // 3. Confirm user still exists in PostgreSQL
        const query = `
            SELECT user_id, name, email, created_at
            FROM users
            WHERE user_id = $1
        `;

        const result = await pool.query(query, [payload.sub]);
        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({
                message: "User account no longer exists."
            });
        }

        // 4. Attach authenticated user to req for downstream controllers
        req.user = user;
        return next();
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                message: "Session expired. Please log in again."
            });
        }

        if (error.name === "JsonWebTokenError") {
            return res.status(401).json({
                message: "Invalid authorization token."
            });
        }

        console.error("Error in requireAuth:", error);
        return res.status(500).json({
            message: "Internal server error during authentication."
        });
    }
}