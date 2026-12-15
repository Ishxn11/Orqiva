const WEAK_SECRET_MARKERS = [
    "secret",
    "changeme",
    "replace_with",
    "default",
    "password",
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
];

function isWeakSecret(value) {
    const lower = String(value || "").toLowerCase();
    return WEAK_SECRET_MARKERS.some((marker) => lower.includes(marker));
}

export function validateEnvironment() {
    const env = process.env.NODE_ENV || "development";
    if (env === "test") return;

    const errors = [];
    const warnings = [];

    const jwtSecret = process.env.JWT_SECRET || "";
    const encKey = process.env.ENCRYPTION_KEY || "";

    if (!jwtSecret || jwtSecret.length < 32) {
        errors.push("JWT_SECRET must be at least 32 characters long.");
    } else if (isWeakSecret(jwtSecret)) {
        const msg = "JWT_SECRET appears to use a weak/placeholder value.";
        if (env === "production" && process.env.ALLOW_DEV_SECRETS !== "true") {
            errors.push(msg);
        } else {
            warnings.push(msg);
        }
    }

    if (!/^[0-9a-fA-F]{64}$/.test(encKey)) {
        errors.push("ENCRYPTION_KEY must be a 64-character hex string (32 bytes).");
    } else if (isWeakSecret(encKey)) {
        const msg = "ENCRYPTION_KEY is using the sample placeholder key.";
        if (env === "production" && process.env.ALLOW_DEV_SECRETS !== "true") {
            errors.push(msg);
        } else {
            warnings.push(msg);
        }
    }

    const hasDb =
        Boolean(process.env.DATABASE_URL) ||
        Boolean(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER);
    if (!hasDb) {
        errors.push("Database configuration is missing (set DATABASE_URL or DB_HOST/DB_NAME/DB_USER).");
    }

    for (const w of warnings) {
        console.warn(`[EnvCheck WARNING] ${w}`);
    }

    if (errors.length > 0) {
        for (const err of errors) {
            console.error(`[EnvCheck FATAL] ${err}`);
        }
        throw new Error("Environment security validation failed. Refusing to start.");
    }
}