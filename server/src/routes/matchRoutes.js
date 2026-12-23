
import express from "express";

import Match from "../models/Match.js";

import {
  getMatches,
  getBalls
} from "../controllers/matchController.js";

import {
  protect,
  adminOnly
} from "../middleware/authMiddleware.js";

import {
  simulateOneBall
} from "../simulator/ballSimulator.js";

const router = express.Router();

// Get all matches
router.get("/", getMatches);

// Create a new match (Admin only)
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const { matchId, team1, team2 } = req.body;

    // Validate input
    if (!matchId || !team1 || !team2) {
      return res.status(400).json({
        message: "Match ID, Team 1 and Team 2 are required."
      });
    }

    const cleanMatchId = String(matchId).trim();
    const cleanTeam1 = String(team1).trim();
    const cleanTeam2 = String(team2).trim();

    if (!cleanMatchId || !cleanTeam1 || !cleanTeam2) {
      return res.status(400).json({
        message: "All fields must contain valid text."
      });
    }

    if (cleanTeam1.toLowerCase() === cleanTeam2.toLowerCase()) {
      return res.status(400).json({
        message: "Both teams cannot be the same."
      });
    }

    // Check duplicate match ID
    const existingMatch = await Match.findOne({
      matchId: cleanMatchId
    });

    if (existingMatch) {
      return res.status(409).json({
        message: "A match with this ID already exists."
      });
    }

    // Create match
    const newMatch = await Match.create({
      matchId: cleanMatchId,
      team1: cleanTeam1,
      team2: cleanTeam2,
      status: "live",
      innings: 1,
      startedOvers: [],
      predictionLockVersion: 0,
      totalRuns: 0,
      wickets: 0,
      currentOver: 0,
      legalBallsInOver: 0,
      nextSeq: 1
    });

    return res.status(201).json({
      message: "Match created successfully.",
      match: newMatch
    });

  } catch (error) {
    console.error("Create match error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This match ID already exists."
      });
    }

    return res.status(500).json({
      message: "Unable to create match."
    });
  }
});

// Get ball-by-ball data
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
