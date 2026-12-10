import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { getRunById, listRuns } from "../controllers/run.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", listRuns);
router.get("/:runId", getRunById);

export default router;