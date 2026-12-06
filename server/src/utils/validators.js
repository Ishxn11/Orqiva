const MAX_BIGINT = 9223372036854775807n;

export function isValidBigIntId(value) {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return false;
    }

    const parsed = BigInt(value);
    return parsed >= 1n && parsed <= MAX_BIGINT;
}