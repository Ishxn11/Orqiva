const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:5000").replace(/\/+$/, "");
const API_BASE_URL = `${API_URL}/api`;
const TOKEN_KEY = "orqiva_token";

let activeRefreshPromise = null;

export function getStoredToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
    // Revoke server-side refresh token and clear HttpOnly cookie
    fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include"
    }).catch(() => {});
}

async function silentRefreshToken() {
    if (!activeRefreshPromise) {
        activeRefreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
            method: "POST",
            credentials: "include"
        })
            .then(async (res) => {
                if (!res.ok) return null;
                const data = await res.json().catch(() => ({}));
                if (data?.token) {
                    saveToken(data.token);
                    return data.token;
                }
                return null;
            })
            .catch(() => null)
            .finally(() => {
                activeRefreshPromise = null;
            });
    }

    return activeRefreshPromise;
}

export async function apiRequest(endpoint, options = {}) {
    const { _retried = false, ...fetchOptions } = options;
    const token = getStoredToken();

    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(fetchOptions.headers || {})
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...fetchOptions,
        credentials: "include",
        headers
    });

    const data = await response.json().catch(() => ({}));

    const isAuthRoute =
        endpoint.startsWith("/auth/login") ||
        endpoint.startsWith("/auth/register") ||
        endpoint.startsWith("/auth/refresh") ||
        endpoint.startsWith("/auth/logout");

    if (response.status === 401 && !isAuthRoute) {
        if (!_retried) {
            const newToken = await silentRefreshToken();
            if (newToken) {
                return apiRequest(endpoint, { ...fetchOptions, _retried: true });
            }
        }

        localStorage.removeItem(TOKEN_KEY);
        window.dispatchEvent(new Event("orqiva:unauthorized"));
    }

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
    }

    return data;
}

export async function registerUser({ name, email, password }) {
    return apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password })
    });
}

export async function loginUser({ email, password }) {
    return apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
    });
}

export async function getCurrentUser() {
    return apiRequest("/auth/me", {
        method: "GET"
    });
}

const RESET_API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:5000").replace(/\/+$/, "");

export async function requestPasswordReset(email) {
    const response = await fetch(`${RESET_API_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.message || "Unable to send reset link.");
    }
    return data;
}

export async function confirmPasswordReset({ token, newPassword }) {
    const response = await fetch(`${RESET_API_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.message || "Unable to reset password.");
    }
    return data;
}
