import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import { broadcastBall } from "../sockets/socketHandler.js";

let simulationTimer = null;
let simulationQueue = Promise.resolve();

const random = (min, max) => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

// Generate one cricket delivery.
const generateOneBall  = async (matchId) => {
  const match = await Match.findOne({ matchId });

  if (!match || match.status !== "live") {
    throw new Error("Live match not found");
  }
  

  // Generate delivery outcome.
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

  // Occasionally generate extras.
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

  // Avoid a wicket on an illegal delivery in this simple simulator.
  if (!legal) {
    wicket = false;
  }

  const totalRuns = batsmanRuns + extras;

  // Atomically reserve the next sequence number.
  const reservedMatch = await Match.findOneAndUpdate(
    {
      matchId,
      status: "live"
    },
    {
      $inc: {
        nextSeq: 1
      }
    },
    {
      new: false
    }
  );

  if (!reservedMatch) {
    throw new Error("Could not reserve sequence number");
  }

  const seq = reservedMatch.nextSeq;

  const over = reservedMatch.currentOver;
  const ballNumber = reservedMatch.legalBallsInOver + 1;

  const ball = await Ball.create({
    matchId,
    seq,
    innings: reservedMatch.innings,
    over,
    ball: ballNumber,
    runs: totalRuns,
    batsmanRuns,
    extras,
    extraType,
    wicket,
    legal
  });

  // Update persistent match state.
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
        currentOver: overCompleted
          ? over + 1
          : over
      }
    }
  );

  const ballData = ball.toObject();

  // Broadcast immediately after persistence.
  await broadcastBall(matchId, ballData);

  return ballData;
};

// Queue deliveries so the simulator doesn't generate overlapping balls.
export const startSimulator = (matchId) => {
  if (simulationTimer) return;

  console.log("Cricket simulator started");

  simulationTimer = setInterval(() => {
  simulateOneBall(matchId).catch((error) => {
    console.error("Simulator error:", error.message);
  });
}, 2500);
};

export const stopSimulator = () => {
  if (simulationTimer) {
    clearInterval(simulationTimer);
    simulationTimer = null;
  }
};

export const simulateOneBall = (matchId) => {
  simulationQueue = simulationQueue.then(
    () => generateOneBall(matchId)
  );

  return simulationQueue;
};