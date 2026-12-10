import { Router } from "express";
import {
    changePassword,
    getCurrentUser,
    loginUser,
    registerUser,
    updateProfile
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", requireAuth, getCurrentUser);
router.patch("/profile", requireAuth, updateProfile);
router.patch("/password", requireAuth, changePassword);

export default router;