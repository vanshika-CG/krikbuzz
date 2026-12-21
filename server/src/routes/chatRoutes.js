import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { chatRateLimit } from "../middleware/chatRateLimit.js";

import {
  sendChatMessage,
  getChatMessages
} from "../controllers/chatController.js";

const router = express.Router();

router.post("/:id/chat", protect, chatRateLimit, sendChatMessage);
router.get("/:id/chat", protect, getChatMessages);

export default router;