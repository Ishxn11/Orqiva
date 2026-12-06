import { apiRequest } from "./authService";

export async function getDashboardStats() {
    return apiRequest("/dashboard/stats", {
        method: "GET"
    });
}

export async function getWorkspaces() {
    return apiRequest("/workspaces", {
        method: "GET"
    });
}

export async function createWorkspace(workspace_name) {
    return apiRequest("/workspaces", {
        method: "POST",
        body: JSON.stringify({ workspace_name })
    });
}

export async function getWorkspaceMembers(workspaceId) {
    return apiRequest(`/workspaces/${workspaceId}/members`, {
        method: "GET"
    });
}

export async function addWorkspaceMember(workspaceId, { email, role }) {
    return apiRequest(`/workspaces/${workspaceId}/members`, {
        method: "POST",
        body: JSON.stringify({ email, role })
    });
}

export async function updateWorkspaceMemberRole(workspaceId, userId, role) {
    return apiRequest(`/workspaces/${workspaceId}/members/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ role })
    });
}

export async function removeWorkspaceMember(workspaceId, userId) {
    return apiRequest(`/workspaces/${workspaceId}/members/${userId}`, {
        method: "DELETE"
    });
}