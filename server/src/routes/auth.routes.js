import { Router } from "express";
import {
    changePassword,
    deleteAccount,
    getCurrentUser,
    loginUser,
    logoutAllDevices,
    logoutUser,
    refreshSession,
    registerUser,
    updateProfile
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/refresh", refreshSession);
router.post("/logout", logoutUser);
router.post("/logout-all", requireAuth, logoutAllDevices);
router.get("/me", requireAuth, getCurrentUser);
router.patch("/profile", requireAuth, updateProfile);
router.patch("/password", requireAuth, changePassword);
router.delete("/account", requireAuth, deleteAccount);

export default router;
