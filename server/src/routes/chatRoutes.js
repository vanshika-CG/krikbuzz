import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { chatRateLimit } from "../middleware/chatRateLimit.js";
import { askRateLimit } from "../middleware/rateLimiters.js";
import {
  validateBody,
  chatMessageSchema,
  askMatchSchema,
} from "../middleware/validate.js";
import { askMatch } from "../controllers/askController.js";

import {
  sendChatMessage,
  getChatMessages,
} from "../controllers/chatController.js";

const router = express.Router();

router.post(
  "/:id/ask",
  protect,
  askRateLimit,
  validateBody(askMatchSchema),
  askMatch
);
router.post(
  "/:id/chat",
  protect,
  chatRateLimit,
  validateBody(chatMessageSchema),
  sendChatMessage
);
router.get("/:id/chat", protect, getChatMessages);

export default router;
