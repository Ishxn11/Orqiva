import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
    activateWorkflow,
    createWorkflow,
    deactivateWorkflow,
    deleteWorkflow,
    getWorkflowById,
    listWorkflows,
    updateWorkflow
} from "../controllers/workflow.controller.js";
import { triggerManualRun } from "../controllers/run.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", listWorkflows);
router.post("/", createWorkflow);
router.get("/:id", getWorkflowById);
router.put("/:id", updateWorkflow);
router.delete("/:id", deleteWorkflow);
router.post("/:id/activate", activateWorkflow);
router.post("/:id/deactivate", deactivateWorkflow);
router.post("/:id/run", triggerManualRun);

export default router;