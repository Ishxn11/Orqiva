import jwt from "jsonwebtoken";

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET is not defined in environment variables.");
    }
    return secret;
}

export function generateToken(user) {
    return jwt.sign(
        {
            sub: String(user.user_id),
            email: user.email
        },
        getJwtSecret(),
        {
            algorithm: "HS256",
            expiresIn: process.env.JWT_EXPIRES_IN || "7d"
        }
    );
}

export function verifyToken(token) {
    return jwt.verify(token, getJwtSecret(), {
        algorithms: ["HS256"]
    });
}