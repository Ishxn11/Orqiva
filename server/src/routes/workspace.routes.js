import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireWorkspaceRole } from "../middleware/workspaceRole.middleware.js";
import {
    addWorkspaceMember,
    createWorkspace,
    deleteWorkspace,
    listWorkspaceMembers,
    listWorkspaces,
    removeWorkspaceMember,
    renameWorkspace,
    updateMemberRole
} from "../controllers/workspace.controller.js";

const router = Router();

router.use(requireAuth);

router.post("/", createWorkspace);
router.get("/", listWorkspaces);

router.patch(
    "/:workspaceId",
    requireWorkspaceRole(["owner", "admin"]),
    renameWorkspace
);

router.delete(
    "/:workspaceId",
    requireWorkspaceRole(["owner"]),
    deleteWorkspace
);

router.get(
    "/:workspaceId/members",
    requireWorkspaceRole(["owner", "admin", "member"]),
    listWorkspaceMembers
);

router.post(
    "/:workspaceId/members",
    requireWorkspaceRole(["owner", "admin"]),
    addWorkspaceMember
);

router.patch(
    "/:workspaceId/members/:userId",
    requireWorkspaceRole(["owner"]),
    updateMemberRole
);

router.delete(
    "/:workspaceId/members/:userId",
    requireWorkspaceRole(["owner", "admin"]),
    removeWorkspaceMember
);

export default router;