import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import { calculateScore } from "../utils/scoreCalculator.js";

// GET ALL MATCHES
export const getMatches = async (req, res) => {
  try {
    const matches = await Match.find();

    const result = await Promise.all(
      matches.map(async (match) => {
        const balls = await Ball.find({
          matchId: match.matchId,
          innings: match.innings
        }).sort({ seq: 1 });

        return {
          ...match.toObject(),
          score: calculateScore(balls)
        };
      })
    );

    res.json(result);

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};

// GET BALLS AFTER A SEQUENCE NUMBER
export const getBalls = async (req, res) => {
  try {
    const { id } = req.params;

    const since = Number(req.query.since ?? 0);

    if (!Number.isSafeInteger(since) || since < 0) {
      return res.status(400).json({
        message: "Invalid sequence number"
      });
    }

    const match = await Match.findOne({
      matchId: id
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    const balls = await Ball.find({
      matchId: id,
      seq: { $gt: since }
    }).sort({ seq: 1 });

    res.json({ balls });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};