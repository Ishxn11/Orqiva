import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
    createIntegrationBodySchema,
    idParamSchema,
    listIntegrationsQuerySchema,
    updateIntegrationBodySchema
} from "../validators/schemas.js";
import {
    createIntegration,
    deleteIntegration,
    listIntegrations,
    testIntegration,
    updateIntegration
} from "../controllers/integration.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", validate({ query: listIntegrationsQuerySchema }), listIntegrations);
router.post("/", validate({ body: createIntegrationBodySchema }), createIntegration);
router.put("/:id", validate({ params: idParamSchema, body: updateIntegrationBodySchema }), updateIntegration);
router.delete("/:id", validate({ params: idParamSchema }), deleteIntegration);
router.post("/:id/test", validate({ params: idParamSchema }), testIntegration);

export default router;
