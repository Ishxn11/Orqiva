export function getValueByPath(source, path) {
    if (!source || typeof path !== "string" || !path.trim()) {
        return undefined;
    }

    const parts = path.trim().split(".");
    let current = source;

    for (const part of parts) {
        if (current === null || current === undefined || typeof current !== "object") {
            return undefined;
        }
        current = current[part];
    }

    return current;
}

export function resolveTemplateString(input, context) {
    if (typeof input !== "string") return input;

    return input.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, expression) => {
        const value = getValueByPath(context, expression);
        if (value === undefined || value === null) return "";
        return typeof value === "object" ? JSON.stringify(value) : String(value);
    });
}

export function resolveConfigTemplates(config, context) {
    if (!config || typeof config !== "object") return {};

    const resolved = {};
    for (const [key, value] of Object.entries(config)) {
        resolved[key] = typeof value === "string"
            ? resolveTemplateString(value, context)
            : value;
    }
    return resolved;
}