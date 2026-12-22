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
router.post("/:id/simulate", protect, adminOnly, async (req, res) => {
  try {
    const ball = await simulateOneBall(req.params.id);

    if (!ball) {
      return res.status(409).json({
        message: "Another server is currently generating a ball. Try again."
      });
    }

    return res.status(201).json({
      message: "Ball generated successfully",
      ball
    });

  } catch (error) {
    console.error("Simulation route error:", error.message);

    return res.status(500).json({
      message: "Unable to generate ball"
    });
  }
});

export default router;