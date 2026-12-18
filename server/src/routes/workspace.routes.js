import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireWorkspaceRole } from "../middleware/workspaceRole.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
    addWorkspaceMemberBodySchema,
    updateMemberRoleBodySchema,
    workspaceIdParamSchema,
    workspaceMemberParamsSchema,
    workspaceNameBodySchema
} from "../validators/schemas.js";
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

router.post("/", validate({ body: workspaceNameBodySchema }), createWorkspace);
router.get("/", listWorkspaces);

router.patch(
    "/:workspaceId",
    validate({ params: workspaceIdParamSchema, body: workspaceNameBodySchema }),
    requireWorkspaceRole(["owner", "admin"]),
    renameWorkspace
);

router.delete(
    "/:workspaceId",
    validate({ params: workspaceIdParamSchema }),
    requireWorkspaceRole(["owner"]),
    deleteWorkspace
);

router.get(
    "/:workspaceId/members",
    validate({ params: workspaceIdParamSchema }),
    requireWorkspaceRole(["owner", "admin", "member"]),
    listWorkspaceMembers
);

router.post(
    "/:workspaceId/members",
    validate({ params: workspaceIdParamSchema, body: addWorkspaceMemberBodySchema }),
    requireWorkspaceRole(["owner", "admin"]),
    addWorkspaceMember
);

router.patch(
    "/:workspaceId/members/:userId",
    validate({ params: workspaceMemberParamsSchema, body: updateMemberRoleBodySchema }),
    requireWorkspaceRole(["owner"]),
    updateMemberRole
);

router.delete(
    "/:workspaceId/members/:userId",
    validate({ params: workspaceMemberParamsSchema }),
    requireWorkspaceRole(["owner", "admin"]),
    removeWorkspaceMember
);

export default router;
