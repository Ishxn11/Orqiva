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

// --- Milestone 3: Workflows ---

export async function getWorkflows({ workspaceId, search = "", status = "all", sort = "updated_desc" }) {
    const params = new URLSearchParams({
        workspaceId: String(workspaceId),
        search,
        status,
        sort
    });

    return apiRequest(`/workflows?${params.toString()}`, {
        method: "GET"
    });
}

export async function createWorkflow({ workspace_id, name, description }) {
    return apiRequest("/workflows", {
        method: "POST",
        body: JSON.stringify({ workspace_id, name, description })
    });
}

export async function getWorkflow(workflowId) {
    return apiRequest(`/workflows/${workflowId}`, {
        method: "GET"
    });
}

export async function updateWorkflow(workflowId, payload) {
    return apiRequest(`/workflows/${workflowId}`, {
        method: "PUT",
        body: JSON.stringify(payload)
    });
}

export async function deleteWorkflow(workflowId) {
    return apiRequest(`/workflows/${workflowId}`, {
        method: "DELETE"
    });
}

export async function activateWorkflow(workflowId) {
    return apiRequest(`/workflows/${workflowId}/activate`, {
        method: "POST"
    });
}

export async function deactivateWorkflow(workflowId) {
    return apiRequest(`/workflows/${workflowId}/deactivate`, {
        method: "POST"
    });
}
// --- Milestone 4: Executions & Logs ---

export async function runWorkflow(workflowId, payload = {}) {
    return apiRequest(`/workflows/${workflowId}/run`, {
        method: "POST",
        body: JSON.stringify({ payload })
    });
}

export async function getRuns({ workspaceId, workflowId = "", status = "all" }) {
    const params = new URLSearchParams({
        workspaceId: String(workspaceId),
        workflowId: String(workflowId),
        status
    });

    return apiRequest(`/runs?${params.toString()}`, {
        method: "GET"
    });
}

export async function getRunDetails(runId) {
    return apiRequest(`/runs/${runId}`, {
        method: "GET"
    });
}