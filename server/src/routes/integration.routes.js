import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
    createIntegration,
    deleteIntegration,
    listIntegrations,
    testIntegration,
    updateIntegration
} from "../controllers/integration.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", listIntegrations);
router.post("/", createIntegration);
router.put("/:id", updateIntegration);
router.delete("/:id", deleteIntegration);
router.post("/:id/test", testIntegration);

export default router;