import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import pool from "../src/config/db.js";

const runTag = Date.now();
const ownerEmail = `test_owner_${runTag}@orqiva.dev`;
const outsiderEmail = `test_outsider_${runTag}@orqiva.dev`;

let ownerToken = "";
let outsiderToken = "";
let ownerUserId = "";
let outsiderUserId = "";
let workspaceId = "";
let workflowId = "";

describe("Orqiva API Integration Suite", () => {
    afterAll(async () => {
        // Clean up temporary test records cleanly without leaving debris in PostgreSQL
        if (workspaceId) {
            await pool.query(
                `
                    UPDATE execution_logs
                    SET node_id = NULL
                    WHERE node_id IN (
                        SELECT wn.node_id
                        FROM workflow_nodes wn
                        INNER JOIN workflows w ON w.workflow_id = wn.workflow_id
                        WHERE w.workspace_id = $1
                    )
                `,
                [workspaceId]
            );
            await pool.query(
                `
                    DELETE FROM workflow_edges
                    WHERE workflow_id IN (
                        SELECT workflow_id FROM workflows WHERE workspace_id = $1
                    )
                `,
                [workspaceId]
            );
            await pool.query(`DELETE FROM workspaces WHERE workspace_id = $1`, [workspaceId]);
        }

        const userIds = [ownerUserId, outsiderUserId].filter(Boolean);
        if (userIds.length > 0) {
            await pool.query(`DELETE FROM users WHERE user_id = ANY($1::bigint[])`, [userIds]);
        }

        await pool.end();
    });

    it("registers owner & outsider users, rejects duplicates, and verifies JWT", async () => {
        const regOwner = await request(app)
            .post("/api/auth/register")
            .send({ name: "Test Owner", email: ownerEmail, password: "Password123!" });

        expect(regOwner.status).toBe(201);
        expect(regOwner.body.token).toBeTruthy();
        expect(regOwner.body.user.password_hash).toBeUndefined();
        ownerToken = regOwner.body.token;
        ownerUserId = regOwner.body.user.user_id;

        const dup = await request(app)
            .post("/api/auth/register")
            .send({ name: "Test Owner", email: ownerEmail, password: "Password123!" });
        expect(dup.status).toBe(409);

        const regOutsider = await request(app)
            .post("/api/auth/register")
            .send({ name: "Test Outsider", email: outsiderEmail, password: "Password123!" });
        expect(regOutsider.status).toBe(201);
        outsiderToken = regOutsider.body.token;
        outsiderUserId = regOutsider.body.user.user_id;

        const unauth = await request(app).get("/api/auth/me");
        expect(unauth.status).toBe(401);

        const me = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${ownerToken}`);
        expect(me.status).toBe(200);
        expect(me.body.user.email).toBe(ownerEmail);
    });

    it("creates a workspace and blocks cross-workspace access", async () => {
        const wsRes = await request(app)
            .post("/api/workspaces")
            .set("Authorization", `Bearer ${ownerToken}`)
            .send({ workspace_name: "Automated Test Workspace" });

        expect(wsRes.status).toBe(201);
        workspaceId = wsRes.body.workspace.workspace_id;

        const forbidden = await request(app)
            .get(`/api/workspaces/${workspaceId}/members`)
            .set("Authorization", `Bearer ${outsiderToken}`);
        expect(forbidden.status).toBe(403);
    });

    it("rejects cyclic workflows and saves/executes a valid workflow", async () => {
        const createRes = await request(app)
            .post("/api/workflows")
            .set("Authorization", `Bearer ${ownerToken}`)
            .send({
                workspace_id: workspaceId,
                name: "Test Pipeline",
                description: "Integration test workflow"
            });

        expect(createRes.status).toBe(201);
        workflowId = createRes.body.workflow.workflow_id;

        // 1. Cyclic graph must be rejected with 400
        const cyclicRes = await request(app)
            .put(`/api/workflows/${workflowId}`)
            .set("Authorization", `Bearer ${ownerToken}`)
            .send({
                name: "Test Pipeline",
                nodes: [
                    {
                        id: "t1",
                        node_type: "trigger",
                        subtype: "manual_trigger",
                        node_name: "Start",
                        position_x: 0,
                        position_y: 0,
                        config: {}
                    },
                    {
                        id: "a1",
                        node_type: "action",
                        subtype: "log_message",
                        node_name: "Log 1",
                        position_x: 200,
                        position_y: 0,
                        config: { message: "Step 1" }
                    },
                    {
                        id: "a2",
                        node_type: "action",
                        subtype: "log_message",
                        node_name: "Log 2",
                        position_x: 400,
                        position_y: 0,
                        config: { message: "Step 2" }
                    }
                ],
                edges: [
                    { source: "t1", target: "a1" },
                    { source: "a1", target: "a2" },
                    { source: "a2", target: "a1" }
                ]
            });

        expect(cyclicRes.status).toBe(400);

        // 2. Valid DAG saves cleanly
        const saveRes = await request(app)
            .put(`/api/workflows/${workflowId}`)
            .set("Authorization", `Bearer ${ownerToken}`)
            .send({
                name: "Test Pipeline",
                nodes: [
                    {
                        id: "t1",
                        node_type: "trigger",
                        subtype: "manual_trigger",
                        node_name: "Start",
                        position_x: 100,
                        position_y: 100,
                        config: {}
                    },
                    {
                        id: "c1",
                        node_type: "condition",
                        subtype: "if_else",
                        node_name: "Check Status",
                        position_x: 350,
                        position_y: 100,
                        config: { field: "payload.status", operator: "equals", value: "active" }
                    },
                    {
                        id: "a1",
                        node_type: "action",
                        subtype: "log_message",
                        node_name: "Log Active",
                        position_x: 600,
                        position_y: 100,
                        config: { message: "User is {{payload.status}}" }
                    }
                ],
                edges: [
                    { source: "t1", target: "c1" },
                    { source: "c1", target: "a1", source_handle: "true" }
                ]
            });

        expect(saveRes.status).toBe(200);
        expect(saveRes.body.nodes).toHaveLength(3);
        expect(saveRes.body.edges).toHaveLength(2);

        // 3. Outsider cannot access or run the workflow
        const outsiderRun = await request(app)
            .post(`/api/workflows/${workflowId}/run`)
            .set("Authorization", `Bearer ${outsiderToken}`)
            .send({ payload: { status: "active" } });
        expect(outsiderRun.status).toBe(404);

        // 4. Owner executes workflow and inspects logs
        const runRes = await request(app)
            .post(`/api/workflows/${workflowId}/run`)
            .set("Authorization", `Bearer ${ownerToken}`)
            .send({ payload: { status: "active" } });

        expect(runRes.status).toBe(201);
        expect(runRes.body.run.status).toBe("completed");
        expect(runRes.body.logs).toHaveLength(3);
    });

    it("encrypts and masks integration secrets", async () => {
        const res = await request(app)
            .post("/api/integrations")
            .set("Authorization", `Bearer ${ownerToken}`)
            .send({
                workspace_id: workspaceId,
                provider: "custom_api",
                credentials: { label: "TestService", api_key: "sk_test_9999" }
            });

        expect(res.status).toBe(201);
        expect(res.body.integration.credentials.api_key).toBe("••••9999");
    });
});