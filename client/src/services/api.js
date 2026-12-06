
const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function getDashboardStats() {
    const response = await fetch(
        `${API_URL}/api/dashboard/stats`
    );

    if (!response.ok) {
        throw new Error("Failed to fetch dashboard statistics");
    }

    return response.json();
}
