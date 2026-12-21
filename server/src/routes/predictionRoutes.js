import express from "express";
import {
  createPrediction,
  getLeaderboard,
} from "../controllers/predictionController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/:id/predictions", protect, createPrediction);
router.get("/:id/leaderboard", getLeaderboard);

export default router;