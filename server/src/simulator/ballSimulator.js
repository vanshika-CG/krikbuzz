
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { scorePredictions } from "../services/predictionService.js";
import { processBallCommentary } from "../services/commentaryService.js";

import { randomUUID } from "node:crypto";

import {
  broadcastBall,
  acquireSimulationLock,
    renewSimulationLock,
  releaseSimulationLock
} from "../sockets/socketHandler.js";

const simulationTimers = new Map();
let simulationQueue = Promise.resolve();

const random = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;


const generateOneBall = async (matchId) => {
  const session = await Match.startSession();

  let ballData;
  let predictionData = null;

  try {
    await session.withTransaction(async () => {
      const match = await Match.findOne({
        matchId,
        status: "live"
      }).session(session);

      if (!match) {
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

      const seq = match.nextSeq;
      const over = match.currentOver;
      const innings = match.innings;
      const ballNumber = match.legalBallsInOver + 1;

      const nextLegalCount = legal
        ? match.legalBallsInOver + 1
        : match.legalBallsInOver;

      const overCompleted = nextLegalCount === 6;

      const ball = new Ball({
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

      await ball.save({ session });

      match.nextSeq += 1;
      match.totalRuns += totalRuns;
      match.wickets += wicket ? 1 : 0;

      match.legalBallsInOver = overCompleted
        ? 0
        : nextLegalCount;

      match.currentOver = overCompleted
        ? over + 1
        : over;

      match.startedOvers.addToSet(`${innings}:${over}`);

      await match.save({ session });

      ballData = ball.toObject();

      if (overCompleted) {
        predictionData = { innings, over };
      }
    });

  } finally {
    await session.endSession();
  }

  // These operations happen only after transaction commits.
  if (predictionData) {
    await scorePredictions(
      matchId,
      predictionData.innings,
      predictionData.over
    );
  }

  await broadcastBall(matchId, ballData);

  processBallCommentary(ballData._id, matchId).catch((error) => {
    console.error("Commentary error:", error.message);
  });

  return ballData;
};


// Manual delivery.
export const simulateOneBall = (matchId) => {
  const task = simulationQueue
    .catch(() => {})
    .then(async () => {
      const lockToken = randomUUID();

      const acquired = await acquireSimulationLock(
        matchId,
        lockToken
      );

      if (!acquired) {
        console.log(
          `Simulation skipped for ${matchId}: another server owns the lock`
        );
        return null;
      }

      let renewalTimer;
      let lockLost = false;

      try {
        console.log(`Simulation lock acquired for ${matchId}`);

        renewalTimer = setInterval(async () => {
          try {
            const renewed = await renewSimulationLock(
              matchId,
              lockToken
            );

            if (!renewed) {
              lockLost = true;
              console.error(`Simulation lock lost for ${matchId}`);
            }
          } catch (error) {
            lockLost = true;
            console.error("Lock renewal failed:", error.message);
          }
        }, 20000);

        
        const ball = await generateOneBall(matchId);

        if (lockLost) {
          console.error("Lock was lost during simulation");
          return null;
        }

        return ball;

      } finally {
        if (renewalTimer) {
          clearInterval(renewalTimer);
        }

        await releaseSimulationLock(matchId, lockToken);

        console.log(`Simulation lock released for ${matchId}`);
      }
    });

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
