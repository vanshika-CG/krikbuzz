import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { generateMatchAnswer } from "../services/aiService.js";

export const askMatch = async (req, res) => {
  try {
    const { id: matchId } = req.params;
    const { question } = req.body;

    const match = await Match.findOne({ matchId }).lean();

    if (!match) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    const recentBalls = await Ball.find({ matchId })
      .sort({ seq: -1 })
      .limit(12)
      .lean();

    const matchContext = {
      teams: [match.team1, match.team2],
      status: match.status,
      innings: match.innings,
      maxOvers: match.maxOvers || 20,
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
      recentDeliveries: recentBalls.reverse().map((ball) => ({
        innings: ball.innings,
        over: ball.over,
        ball: ball.ball,
        batter: ball.batter,
        bowler: ball.bowler,
        runs: ball.runs,
        extraType: ball.extraType,
        wicket: ball.wicket,
        dismissalType: ball.dismissalType,
        extras: ball.extras,
        commentary: ball.commentary,
      })),
    };

    const answer = await generateMatchAnswer(question, matchContext);

    if (answer === "INSUFFICIENT_DATA") {
      return res.status(200).json({
        answer: "I don't have enough match data to answer that question.",
      });
    }

    return res.status(200).json({ answer });
  } catch (error) {
    console.error("Ask Match error:", error.message);

    return res.status(503).json({
      message: "Ask Match is temporarily unavailable",
    });
  }
};
