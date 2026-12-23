import express from "express";

import { signup, login, getMe } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authRateLimit } from "../middleware/rateLimiters.js";
import { validateBody, signupSchema, loginSchema } from "../middleware/validate.js";

const router = express.Router();

router.post("/signup", authRateLimit, validateBody(signupSchema), signup);
router.post("/login", authRateLimit, validateBody(loginSchema), login);
router.get("/me", protect, getMe);

export default router;
