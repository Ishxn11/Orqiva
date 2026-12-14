import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { listAuditLogs } from "../controllers/audit.controller.js";

const router = Router();

router.use(requireAuth);
router.get("/", listAuditLogs);

export default router;