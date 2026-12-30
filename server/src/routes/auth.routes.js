import { Router } from "express";
import {
    changePassword,
    deleteAccount,
    forgotPassword,
    getCurrentUser,
    loginUser,
    logoutAllDevices,
    logoutUser,
    refreshSession,
    registerUser,
    resetPassword,
    updateProfile
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
    changePasswordSchema,
    deleteAccountSchema,
    forgotPasswordSchema,
    loginSchema,
    registerSchema,
    resetPasswordSchema,
    updateProfileSchema
} from "../validators/schemas.js";

const router = Router();

router.post("/register", validate({ body: registerSchema }), registerUser);
router.post("/login", validate({ body: loginSchema }), loginUser);
router.post("/forgot-password", validate({ body: forgotPasswordSchema }), forgotPassword);
router.post("/reset-password", validate({ body: resetPasswordSchema }), resetPassword);
router.post("/refresh", refreshSession);
router.post("/logout", logoutUser);
router.post("/logout-all", requireAuth, logoutAllDevices);
router.get("/me", requireAuth, getCurrentUser);
router.patch("/profile", requireAuth, validate({ body: updateProfileSchema }), updateProfile);
router.patch("/password", requireAuth, validate({ body: changePasswordSchema }), changePassword);
router.delete("/account", requireAuth, validate({ body: deleteAccountSchema }), deleteAccount);

export default router;
