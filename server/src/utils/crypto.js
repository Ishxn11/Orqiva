import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

const SECRET_FIELDS_BY_PROVIDER = {
    smtp: ["pass"],
    slack: ["webhook_url"],
    discord: ["webhook_url"],
    gemini: ["api_key"],
    openai: ["api_key"],
    groq: ["api_key"],
    openrouter: ["api_key"],
    anthropic: ["api_key"],
    custom_api: ["api_key"]
};

function getEncryptionKey() {
    const hexKey = process.env.ENCRYPTION_KEY;
    if (!hexKey || !/^[0-9a-fA-F]{64}$/.test(hexKey)) {
        throw new Error(
            "ENCRYPTION_KEY must be a 64-character hex string in server/.env."
        );
    }
    return Buffer.from(hexKey, "hex");
}

export function encryptValue(plainText) {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(String(plainText), "utf8", "hex");
    encrypted += cipher.final("hex");

    const authTag = cipher.getAuthTag().toString("hex");
    const str = String(plainText);

    return {
        _encrypted: true,
        iv: iv.toString("hex"),
        authTag,
        ciphertext: encrypted,
        last4: str.length >= 4 ? str.slice(-4) : ""
    };
}

export function decryptValue(payload) {
    if (!payload || !payload._encrypted) return payload;

    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(payload.iv, "hex"),
    { authTagLength: 16 }
);

    decipher.setAuthTag(Buffer.from(payload.authTag, "hex"));

    let decrypted = decipher.update(payload.ciphertext, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
}

export function encryptCredentials(provider, rawCreds, existingStored = {}) {
    const secretFields = SECRET_FIELDS_BY_PROVIDER[provider] || [];
    const stored = {};

    for (const [key, value] of Object.entries(rawCreds || {})) {
        if (secretFields.includes(key)) {
            if (typeof value === "string" && value.trim()) {
                stored[key] = encryptValue(value.trim());
            } else if (existingStored[key]?._encrypted) {
                // Preserve existing encrypted secret when left blank during an edit
                stored[key] = existingStored[key];
            }
        } else if (value !== undefined && value !== null) {
            stored[key] = typeof value === "string" ? value.trim() : value;
        }
    }

    return stored;
}

export function maskCredentials(storedCreds) {
    const masked = {};
    for (const [key, value] of Object.entries(storedCreds || {})) {
        if (value && typeof value === "object" && value._encrypted) {
            masked[key] = value.last4 ? `••••${value.last4}` : "••••••••";
        } else {
            masked[key] = value;
        }
    }
    return masked;
}

export function decryptCredentials(storedCreds) {
    const decrypted = {};
    for (const [key, value] of Object.entries(storedCreds || {})) {
        if (value && typeof value === "object" && value._encrypted) {
            decrypted[key] = decryptValue(value);
        } else {
            decrypted[key] = value;
        }
    }
    return decrypted;
}