import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";
import { scorePredictions } from "../services/predictionService.js";
import {
  processBallCommentary,
  processInningsSummary,
} from "../services/commentaryService.js";
import { sendWicketPushNotifications } from "../services/pushService.js";
import {
  getTeamPlayers,
  getBowlersForTeam,
  rollBallOutcome,
} from "../utils/cricketHelpers.js";

import { randomUUID } from "node:crypto";

import {
  broadcastBall,
  broadcastMatchUpdate,
  broadcastOverScored,
  acquireSimulationLock,
  renewSimulationLock,
  releaseSimulationLock,
} from "../sockets/socketHandler.js";

const simulationTimers = new Map();
let simulationQueue = Promise.resolve();

const getInningsTeams = (match) => {
  const isSecond = (match.innings || 1) === 2;
  return {
    battingTeam: isSecond ? match.team2 : match.team1,
    bowlingTeam: isSecond ? match.team1 : match.team2,
  };
};

const generateOneBall = async (matchId) => {
  const session = await Match.startSession();

  let ballData;
  let predictionData = null;
  let updatedMatchSummary = null;
  let matchCompleted = false;
  let didResetDemo = false;
  let endedInnings = null;

  try {
    await session.withTransaction(async () => {
      let match = await Match.findOne({
        matchId,
        status: "live",
      }).session(session);

      if (!match && matchId === "demo") {
        const completedDemo = await Match.findOne({
          matchId: "demo",
          status: "completed",
        }).session(session);

        if (completedDemo) {
          await Promise.all([
            Ball.deleteMany({ matchId: "demo" }).session(session),
            Prediction.deleteMany({ matchId: "demo" }).session(session),
          ]);

          const freshBatting = getTeamPlayers(completedDemo.team1);
          const freshBowling = getBowlersForTeam(completedDemo.team2);

          completedDemo.status = "live";
          completedDemo.innings = 1;
          completedDemo.firstInningsRuns = null;
          completedDemo.target = null;
          completedDemo.result = null;
          completedDemo.striker = freshBatting[0];
          completedDemo.nonStriker = freshBatting[1];
          completedDemo.bowler = freshBowling[0];
          completedDemo.nextBatterIndex = 2;
          completedDemo.startedOvers = [];
          completedDemo.totalRuns = 0;
          completedDemo.wickets = 0;
          completedDemo.currentOver = 1;
          completedDemo.legalBallsInOver = 0;
          completedDemo.inningsSummaries = [];
          // Keep nextSeq monotonic so connected/reconnecting clients never miss balls.
          match = completedDemo;
          didResetDemo = true;
        }
      }

      if (!match) {
        throw new Error("LIVE_MATCH_NOT_FOUND");
      }

      const maxOvers = Math.max(1, match.maxOvers || 20);
      const { battingTeam, bowlingTeam } = getInningsTeams(match);
      const battingSquad = getTeamPlayers(battingTeam);
      const bowlingAttack = getBowlersForTeam(bowlingTeam);

      // Initialize batter/bowler for legacy matches created before roster tracking
      if (!match.striker) match.striker = battingSquad[0];
      if (!match.nonStriker) match.nonStriker = battingSquad[1];
      if (!match.bowler) {
        const bowlerIdx = Math.max(0, (match.currentOver - 1) % bowlingAttack.length);
        match.bowler = bowlingAttack[bowlerIdx];
      }

      const {
        batsmanRuns,
        extras,
        extraType,
        legal,
        wicket,
        dismissalType,
        totalRuns,
      } = rollBallOutcome();

      const latestBall = await Ball.findOne({ matchId })
        .sort({ seq: -1 })
        .select("seq")
        .session(session)
        .lean();
      const seq = Math.max(match.nextSeq || 1, (latestBall?.seq || 0) + 1);
      const over = Math.max(1, match.currentOver || 1);
      const innings = match.innings || 1;
      const ballNumber = legal
        ? match.legalBallsInOver + 1
        : Math.min(6, match.legalBallsInOver + 1);

      const batter = match.striker;
      const bowler = match.bowler;

      const nextLegalCount = legal
        ? match.legalBallsInOver + 1
        : match.legalBallsInOver;

      const overCompleted = legal && nextLegalCount === 6;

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
        dismissalType,
        batter,
        bowler,
        legal,
      });

      await ball.save({ session });

      match.nextSeq = seq + 1;
      match.totalRuns += totalRuns;
      match.wickets += wicket ? 1 : 0;
      match.startedOvers.addToSet(`${innings}:${over}`);

      // Rotate strike on odd runs scored off bat or byes/leg-byes
      const runningRuns = extraType === "wide" ? 0 : batsmanRuns + (extraType === "bye" || extraType === "leg-bye" ? extras : 0);
      if (wicket) {
        const nextIdx = match.nextBatterIndex ?? 2;
        if (nextIdx < battingSquad.length) {
          match.striker = battingSquad[nextIdx];
          match.nextBatterIndex = nextIdx + 1;
        }
      } else if (runningRuns % 2 === 1) {
        const temp = match.striker;
        match.striker = match.nonStriker;
        match.nonStriker = temp;
      }

      const allOut = match.wickets >= 10;
      const oversExhausted = overCompleted && over >= maxOvers;
      const targetChased =
        innings === 2 &&
        typeof match.target === "number" &&
        match.totalRuns >= match.target;

      if (overCompleted || allOut || targetChased) {
        predictionData = { innings, over };
      }

      if (innings === 1 && (allOut || oversExhausted)) {
        endedInnings = 1;
        // Switch cleanly to 2nd innings
        match.firstInningsRuns = match.totalRuns;
        match.target = match.totalRuns + 1;
        match.innings = 2;
        match.totalRuns = 0;
        match.wickets = 0;
        match.currentOver = 1;
        match.legalBallsInOver = 0;

        const nextBattingSquad = getTeamPlayers(match.team2);
        const nextBowlingAttack = getBowlersForTeam(match.team1);
        match.striker = nextBattingSquad[0];
        match.nonStriker = nextBattingSquad[1];
        match.nextBatterIndex = 2;
        match.bowler = nextBowlingAttack[0];
      } else if (innings === 2 && (targetChased || allOut || oversExhausted)) {
        endedInnings = 2;
        match.status = "completed";
        match.legalBallsInOver = overCompleted ? 0 : nextLegalCount;
        match.currentOver = overCompleted ? over : over;
        matchCompleted = true;

        if (targetChased) {
          const wicketsLeft = Math.max(0, 10 - match.wickets);
          match.result = `${match.team2} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
        } else if (match.firstInningsRuns !== null) {
          const diff = match.firstInningsRuns - match.totalRuns;
          if (diff > 0) {
            match.result = `${match.team1} won by ${diff} run${diff === 1 ? "" : "s"}`;
          } else {
            match.result = "Match tied";
          }
        } else {
          match.result = "Match completed";
        }
      } else {
        match.legalBallsInOver = overCompleted ? 0 : nextLegalCount;
        match.currentOver = overCompleted ? over + 1 : over;

        if (overCompleted) {
          // End of over: swap strike and change bowler
          const temp = match.striker;
          match.striker = match.nonStriker;
          match.nonStriker = temp;
          match.bowler = bowlingAttack[(match.currentOver - 1) % bowlingAttack.length];
        }
      }

      await match.save({ session });

      ballData = ball.toObject();
      updatedMatchSummary = {
        status: match.status,
        innings: match.innings,
        maxOvers: match.maxOvers,
        firstInningsRuns: match.firstInningsRuns,
        target: match.target,
        result: match.result,
        striker: match.striker,
        nonStriker: match.nonStriker,
        bowler: match.bowler,
        totalRuns: match.totalRuns,
        wickets: match.wickets,
        currentOver: match.currentOver,
        legalBallsInOver: match.legalBallsInOver,
        startedOvers: match.startedOvers,
        inningsSummaries: match.inningsSummaries,
        simulatorRunning: simulationTimers.has(matchId),
      };
    });
  } finally {
    await session.endSession();
  }

  // Stop background timer automatically once match finishes (except demo, which loops forever)
  if (matchCompleted && matchId !== "demo") {
    stopSimulator(matchId);
    if (updatedMatchSummary) updatedMatchSummary.simulatorRunning = false;
  }

  // Score predictions after transaction commits
  if (predictionData) {
    const scored = await scorePredictions(
      matchId,
      predictionData.innings,
      predictionData.over
    );
    if (scored) {
      broadcastOverScored(matchId, scored);
    }
  }

  if (didResetDemo && updatedMatchSummary) {
    broadcastMatchUpdate(matchId, { ...updatedMatchSummary, reset: true });
  }

  await broadcastBall(matchId, ballData);

  if (!didResetDemo && updatedMatchSummary) {
    broadcastMatchUpdate(matchId, updatedMatchSummary);
  }

  processBallCommentary(ballData._id, matchId).catch((error) => {
    console.error("Commentary error:", error.message);
  });

  if (ballData.wicket) {
    sendWicketPushNotifications(matchId, {
      title: `WICKET! ${matchId.toUpperCase()}`,
      body: `${ballData.batter || "Batter"} out (${ballData.dismissalType || "out"}) — Over ${ballData.over}.${ballData.ball}`,
      url: `/match/${matchId}`,
      tag: `wicket-${matchId}-${ballData.seq}`,
    }).catch((error) => {
      console.error("Wicket push notification error:", error.message);
    });
  }

  if (endedInnings !== null) {
    processInningsSummary(matchId, endedInnings).catch((error) => {
      console.error("Innings summary error:", error.message);
    });
  }

  return ballData;
};

// Manual delivery.
export const simulateOneBall = (matchId) => {
  const task = simulationQueue
    .catch(() => {})
    .then(async () => {
      const lockToken = randomUUID();

      const acquired = await acquireSimulationLock(matchId, lockToken);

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
            const renewed = await renewSimulationLock(matchId, lockToken);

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

export const isSimulatorRunning = (matchId) => simulationTimers.has(matchId);

export const getRunningSimulators = () => Array.from(simulationTimers.keys());

// Start automatic simulation.
export const startSimulator = (matchId, interval = 2500) => {
  if (simulationTimers.has(matchId)) {
    return false;
  }

  console.log(`Simulator started for ${matchId} (${interval}ms)`);

  const timer = setInterval(() => {
    simulateOneBall(matchId).catch((error) => {
      if (error.message === "LIVE_MATCH_NOT_FOUND") {
        stopSimulator(matchId);
        return;
      }
      console.error("Simulator error:", error.message);
    });
  }, interval);

  simulationTimers.set(matchId, timer);
  broadcastMatchUpdate(matchId, { simulatorRunning: true });
  return true;
};

// Stop automatic simulation.
export const stopSimulator = (matchId) => {
  const timer = simulationTimers.get(matchId);

  if (timer) {
    clearInterval(timer);
    simulationTimers.delete(matchId);
    console.log(`Simulator stopped for ${matchId}`);
    broadcastMatchUpdate(matchId, { simulatorRunning: false });
    return true;
  }
  return false;
};

// Stop all simulators.
export const stopAllSimulators = () => {
  for (const matchId of simulationTimers.keys()) {
    stopSimulator(matchId);
  }
};
