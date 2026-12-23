import express from "express";
import {
  createPrediction,
  getMyPredictions,
  getLeaderboard,
} from "../controllers/predictionController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateBody, predictionSchema } from "../middleware/validate.js";

const router = express.Router();

router.post(
  "/:id/predictions",
  protect,
  validateBody(predictionSchema),
  createPrediction
);
router.get("/:id/predictions/me", protect, getMyPredictions);
router.get("/:id/leaderboard", getLeaderboard);

export default router;
