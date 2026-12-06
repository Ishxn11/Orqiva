const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const API_BASE_URL = `${API_URL}/api`;
const TOKEN_KEY = "orqiva_token";

export function getStoredToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(endpoint, options = {}) {
    const token = getStoredToken();

    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));

    if (
        response.status === 401 &&
        !endpoint.startsWith("/auth/login") &&
        !endpoint.startsWith("/auth/register")
    ) {
        clearToken();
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