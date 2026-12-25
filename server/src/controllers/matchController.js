import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { calculateScore } from "../utils/scoreCalculator.js";
import { isSimulatorRunning } from "../simulator/ballSimulator.js";
import { broadcastMatchUpdate } from "../sockets/socketHandler.js";

// Grace window after scheduledAt before auto-cancelling an unstarted match (default 5 min)
const SCHEDULE_GRACE_MS = Math.max(
  0,
  Number(process.env.SCHEDULE_GRACE_MS ?? 5 * 60 * 1000)
);

// Automatically cancel unplayed scheduled matches after their scheduled date passes,
// or mark as completed (showing scores) if deliveries were already bowled.
export const reconcileScheduledMatches = async () => {
  const cutoff = new Date(Date.now() - SCHEDULE_GRACE_MS);
  const expired = await Match.find({
    status: "scheduled",
    scheduledAt: { $ne: null, $lte: cutoff },
  });

  for (const match of expired) {
    const ballsCount = await Ball.countDocuments({ matchId: match.matchId });

    if (ballsCount > 0) {
      match.status = "completed";
      if (!match.result) {
        match.result = `${match.innings === 2 ? match.team2 : match.team1} finished ${match.totalRuns}/${match.wickets}`;
      }
    } else {
      match.status = "cancelled";
      match.result = "Match cancelled — scheduled time passed";
    }

    await match.save();
    broadcastMatchUpdate(match.matchId, {
      status: match.status,
      result: match.result,
      simulatorRunning: false,
    });
  }
};

const buildMatchPayload = async (match) => {
  const allBalls = await Ball.find({ matchId: match.matchId }).sort({ seq: 1 });
  const innings1Balls = allBalls.filter((b) => (b.innings || 1) === 1);
  const innings2Balls = allBalls.filter((b) => (b.innings || 1) === 2);

  const innings1Score = calculateScore(innings1Balls);
  const innings2Score = calculateScore(innings2Balls);
  const activeScore = match.innings === 2 ? innings2Score : innings1Score;

  const maxOvers = Math.max(1, match.maxOvers || 20);
  const totalBallsInInnings = maxOvers * 6;
  const ballsRemaining =
    match.innings === 2
      ? Math.max(0, totalBallsInInnings - activeScore.legalBalls)
      : Math.max(0, totalBallsInInnings - activeScore.legalBalls);
  const requiredRuns =
    match.innings === 2 && typeof match.target === "number"
      ? Math.max(0, match.target - activeScore.runs)
      : null;
  const requiredRunRate =
    requiredRuns !== null && ballsRemaining > 0
      ? Number((requiredRuns / (ballsRemaining / 6)).toFixed(2))
      : null;

  return {
    ...match.toObject(),
    score: activeScore,
    innings1Score,
    innings2Score,
    requiredRuns,
    ballsRemaining,
    requiredRunRate,
    simulatorRunning: isSimulatorRunning(match.matchId),
  };
};

// GET ALL MATCHES
export const getMatches = async (req, res) => {
  try {
    await reconcileScheduledMatches();
    const matches = await Match.find().sort({ createdAt: -1 });
    const result = await Promise.all(matches.map(buildMatchPayload));
    res.json(result);
  } catch (error) {
    res.status(500).json({
      message: error.message,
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
        message: "Invalid sequence number",
      });
    }

    const match = await Match.findOne({
      matchId: id,
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    const balls = await Ball.find({
      matchId: id,
      seq: { $gt: since },
    }).sort({ seq: 1 });

    res.json({ balls });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};
