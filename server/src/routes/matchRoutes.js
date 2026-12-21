import express from "express";

import {
  getMatches,
  getBalls
} from "../controllers/matchController.js";

import { protect, adminOnly } from "../middleware/authMiddleware.js";

import { simulateOneBall } from "../simulator/ballSimulator.js";

const router = express.Router();

router.get("/", getMatches);

router.get("/:id/balls", getBalls);

// Admin-only manual simulation
router.post(
  "/:id/simulate",
  protect,
  adminOnly,
  async (req, res) => {
    try {
      const ball = await simulateOneBall(req.params.id);

      res.status(201).json({
        message: "Ball generated",
        ball
      });

    } catch (error) {
      res.status(500).json({
        message: error.message
      });
    }
  }
);

export default router;