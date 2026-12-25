
import Ball from "../models/Ball.js";
import Match from "../models/Match.js";
import {
  generateBallCommentary,
  generateInningsSummary,
} from "./aiService.js";
import {
  broadcastCommentary,
  broadcastInningsSummary,
} from "../sockets/socketHandler.js";
import { buildInningsSummaryStats } from "../utils/scoreCalculator.js";

export const processBallCommentary = async (ballId, matchId) => {
  try {
    const [ball, match] = await Promise.all([
      Ball.findById(ballId),
      Match.findOne({ matchId })
    ]);

    if (!ball || !match) return;

    const commentary = await generateBallCommentary(ball, match);

    await Ball.updateOne(
      { _id: ballId },
      { $set: { commentary } }
    );

    broadcastCommentary(matchId, {
      ballId,
      seq: ball.seq,
      commentary
    });

  } catch (error) {
    console.error("AI commentary error:", error.message);
  }
};

export const processInningsSummary = async (matchId, innings) => {
  try {
    const [match, balls] = await Promise.all([
      Match.findOne({ matchId }).lean(),
      Ball.find({ matchId, innings }).sort({ seq: 1 }).lean(),
    ]);

    if (!match || balls.length === 0) return null;

    const team = innings === 2 ? match.team2 : match.team1;
    const stats = buildInningsSummaryStats(balls);
    const { summary, highlights } = await generateInningsSummary(
      match,
      innings,
      team,
      stats
    );

    const entry = {
      innings,
      team,
      scoreText: `${stats.score.runs}/${stats.score.wickets} (${stats.score.overs} ov)`,
      summary,
      highlights,
      createdAt: new Date(),
    };

    // Replace any previous summary for this innings atomically
    await Match.updateOne(
      { matchId },
      { $pull: { inningsSummaries: { innings } } }
    );
    await Match.updateOne(
      { matchId },
      { $push: { inningsSummaries: entry } }
    );

    broadcastInningsSummary(matchId, entry);
    return entry;
  } catch (error) {
    console.error("Innings summary error:", error.message);
    return null;
  }
};
