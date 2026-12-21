
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { scorePredictions } from "../services/predictionService.js";
import { broadcastBall } from "../sockets/socketHandler.js";
import { processBallCommentary } from "../services/commentaryService.js";

const simulationTimers = new Map();
let simulationQueue = Promise.resolve();

const random = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const generateOneBall = async (matchId) => {
  const match = await Match.findOne({ matchId });

  if (!match || match.status !== "live") {
    throw new Error("Live match not found");
  }

  const outcome = Math.random();

  let batsmanRuns = 0;
  let extras = 0;
  let extraType = "none";
  let legal = true;
  let wicket = false;

  if (outcome < 0.04) {
    wicket = true;
  } else if (outcome < 0.30) {
    batsmanRuns = 0;
  } else if (outcome < 0.55) {
    batsmanRuns = 1;
  } else if (outcome < 0.70) {
    batsmanRuns = 2;
  } else if (outcome < 0.80) {
    batsmanRuns = 3;
  } else if (outcome < 0.94) {
    batsmanRuns = 4;
  } else {
    batsmanRuns = 6;
  }

  const extraChance = Math.random();

  if (extraChance < 0.03) {
    extraType = "wide";
    extras = 1;
    legal = false;
  } else if (extraChance < 0.05) {
    extraType = "no-ball";
    extras = 1;
    legal = false;
  } else if (extraChance < 0.07) {
    extraType = "bye";
    extras = random(1, 2);
  }

  if (!legal) wicket = false;

  const totalRuns = batsmanRuns + extras;

  // Reserve sequence and lock the current over atomically.
  const reservedMatch = await Match.findOneAndUpdate(
    { matchId, status: "live" },
    {
      $inc: { nextSeq: 1 },
      $addToSet: {
        startedOvers: `${match.innings}:${match.currentOver}`
      }
    },
    { new: false }
  );

  if (!reservedMatch) {
    throw new Error("Could not reserve sequence number");
  }

  const seq = reservedMatch.nextSeq;
  const over = reservedMatch.currentOver;
  const innings = reservedMatch.innings;
  const ballNumber = reservedMatch.legalBallsInOver + 1;

  const ball = await Ball.create({
    matchId,
    seq,
    innings,
    over,
    ball: ballNumber,
    runs: totalRuns,
    batsmanRuns,
    extras,
    extraType,
    wicket,
    legal
  });

  const nextLegalCount = legal
    ? reservedMatch.legalBallsInOver + 1
    : reservedMatch.legalBallsInOver;

  const overCompleted = nextLegalCount === 6;

  await Match.updateOne(
    { matchId },
    {
      $inc: {
        totalRuns,
        wickets: wicket ? 1 : 0
      },
      $set: {
        legalBallsInOver: overCompleted ? 0 : nextLegalCount,
        currentOver: overCompleted ? over + 1 : over
      }
    }
  );

  // Score predictions only after the over is completed.
  if (overCompleted) {
    await scorePredictions(matchId, innings, over);
  }

const ballData = ball.toObject();

// Broadcast score immediately.
await broadcastBall(matchId, ballData);

// Generate AI commentary in the background.
processBallCommentary(ball._id, matchId);

return ballData;
};

// Manual delivery.
export const simulateOneBall = (matchId) => {
  const task = simulationQueue
    .catch(() => {}) // Recover from a previous failed task.
    .then(() => generateOneBall(matchId));

  simulationQueue = task.catch(() => {});

  return task;
};

// Start automatic simulation.
export const startSimulator = (matchId, interval = 2500) => {
  if (simulationTimers.has(matchId)) {
    return;
  }

  console.log(`Simulator started for ${matchId}`);

  const timer = setInterval(() => {
    simulateOneBall(matchId).catch((error) => {
      console.error("Simulator error:", error.message);
    });
  }, interval);

  simulationTimers.set(matchId, timer);
};

// Stop automatic simulation.
export const stopSimulator = (matchId) => {
  const timer = simulationTimers.get(matchId);

  if (timer) {
    clearInterval(timer);
    simulationTimers.delete(matchId);
    console.log(`Simulator stopped for ${matchId}`);
  }
};

// Stop all simulators.
export const stopAllSimulators = () => {
  for (const matchId of simulationTimers.keys()) {
    stopSimulator(matchId);
  }
};
