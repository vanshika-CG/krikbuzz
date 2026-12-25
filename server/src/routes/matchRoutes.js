import express from "express";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";
import ChatMessage from "../models/ChatMessage.js";

import { getMatches, getBalls } from "../controllers/matchController.js";

import { protect, adminOnly } from "../middleware/authMiddleware.js";
import {
  validateBody,
  createMatchSchema,
  updateMatchStatusSchema,
  simulatorStartSchema,
} from "../middleware/validate.js";

import {
  simulateOneBall,
  startSimulator,
  stopSimulator,
  isSimulatorRunning,
} from "../simulator/ballSimulator.js";

import { broadcastMatchUpdate } from "../sockets/socketHandler.js";
import { getTeamPlayers, getBowlersForTeam } from "../utils/cricketHelpers.js";

const router = express.Router();

// Get all matches
router.get("/", getMatches);

// Create a new match (Admin only)
router.post(
  "/",
  protect,
  adminOnly,
  validateBody(createMatchSchema),
  async (req, res) => {
    try {
      const { matchId, team1, team2, maxOvers, scheduledAt, venue } = req.body;

      // Check duplicate match ID
      const existingMatch = await Match.findOne({ matchId });

      if (existingMatch) {
        return res.status(409).json({
          message: "A match with this ID already exists.",
        });
      }

      const battingSquad = getTeamPlayers(team1);
      const bowlingAttack = getBowlersForTeam(team2);
      const isFutureSchedule =
        scheduledAt instanceof Date && scheduledAt.getTime() > Date.now();

      // Create match (NOTE: currentOver starts at 1, matching schema & prediction rules!)
      const newMatch = await Match.create({
        matchId,
        team1,
        team2,
        status: isFutureSchedule ? "scheduled" : "live",
        scheduledAt: scheduledAt || null,
        venue: venue || null,
        innings: 1,
        maxOvers,
        firstInningsRuns: null,
        target: null,
        result: null,
        striker: battingSquad[0],
        nonStriker: battingSquad[1],
        bowler: bowlingAttack[0],
        nextBatterIndex: 2,
        startedOvers: [],
        predictionLockVersion: 0,
        totalRuns: 0,
        wickets: 0,
        currentOver: 1,
        legalBallsInOver: 0,
        nextSeq: 1,
      });

      return res.status(201).json({
        message: "Match created successfully.",
        match: newMatch,
      });
    } catch (error) {
      console.error("Create match error:", error);

      if (error.code === 11000) {
        return res.status(409).json({
          message: "This match ID already exists.",
        });
      }

      return res.status(500).json({
        message: "Unable to create match.",
      });
    }
  }
);

// Update match status (Admin only)
router.patch(
  "/:id/status",
  protect,
  adminOnly,
  validateBody(updateMatchStatusSchema),
  async (req, res) => {
    try {
      const { status, result } = req.body;
      const update = { status };
      if (result !== undefined) update.result = result;
      if (status === "live" && result === undefined) update.result = null;

      const match = await Match.findOneAndUpdate(
        { matchId: req.params.id },
        { $set: update },
        { new: true }
      );

      if (!match) {
        return res.status(404).json({ message: "Match not found." });
      }

      if (status === "completed" || status === "cancelled" || status === "scheduled") {
        stopSimulator(match.matchId);
      }
      if (status === "cancelled" && !match.result) {
        match.result = "Match cancelled by admin";
        await match.save();
      }

      broadcastMatchUpdate(match.matchId, {
        status: match.status,
        result: match.result,
        simulatorRunning: isSimulatorRunning(match.matchId),
      });

      return res.json({
        message: `Match marked as ${status}.`,
        match,
      });
    } catch (error) {
      console.error("Update status error:", error.message);
      return res.status(500).json({ message: "Unable to update match status." });
    }
  }
);

// Delete a match and all related records (Admin only)
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    const matchId = req.params.id;
    const deleted = await Match.findOneAndDelete({ matchId });

    if (!deleted) {
      return res.status(404).json({ message: "Match not found." });
    }

    stopSimulator(matchId);

    await Promise.all([
      Ball.deleteMany({ matchId }),
      Prediction.deleteMany({ matchId }),
      ChatMessage.deleteMany({ matchId }),
    ]);

    return res.json({
      message: `Match "${matchId}" deleted successfully.`,
    });
  } catch (error) {
    console.error("Delete match error:", error.message);
    return res.status(500).json({ message: "Unable to delete match." });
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
        message: "Another server is currently generating a ball. Try again.",
      });
    }

    return res.status(201).json({
      message: "Ball generated successfully",
      ball,
    });
  } catch (error) {
    if (error.message === "LIVE_MATCH_NOT_FOUND") {
      return res.status(404).json({
        message: "Live match not found.",
      });
    }

    console.error("Simulation route error:", error.message);

    return res.status(500).json({
      message: "Unable to generate ball",
    });
  }
});

// Simulator status & server-side auto-simulation controls (Admin)
router.get("/:id/simulator", async (req, res) => {
  return res.json({
    matchId: req.params.id,
    running: isSimulatorRunning(req.params.id),
  });
});

router.post(
  "/:id/simulator/start",
  protect,
  adminOnly,
  validateBody(simulatorStartSchema),
  async (req, res) => {
    try {
      const match = await Match.findOne({ matchId: req.params.id });
      if (!match) {
        return res.status(404).json({ message: "Match not found." });
      }
      if (match.status !== "live") {
        return res.status(400).json({
          message: `Cannot start simulator on a ${match.status} match. Set it to live first.`,
        });
      }

      const intervalMs = req.body.intervalMs || 2500;
      const started = startSimulator(match.matchId, intervalMs);

      return res.json({
        message: started
          ? "Server-side auto-simulator started."
          : "Simulator is already running.",
        matchId: match.matchId,
        running: true,
        intervalMs,
      });
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }
);

router.post("/:id/simulator/stop", protect, adminOnly, async (req, res) => {
  const stopped = stopSimulator(req.params.id);
  return res.json({
    message: stopped
      ? "Server-side auto-simulator stopped."
      : "Simulator was not running.",
    matchId: req.params.id,
    running: false,
  });
});

export default router;
