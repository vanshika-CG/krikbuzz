import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { generateMatchAnswer } from "../services/aiService.js";
import { buildInningsSummaryStats } from "../utils/scoreCalculator.js";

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

    const allBalls = await Ball.find({ matchId })
      .sort({ seq: 1 })
      .select(
        "seq innings over ball batter bowler runs batsmanRuns extras extraType wicket dismissalType legal commentary"
      )
      .lean();

    const innings1Balls = allBalls.filter((b) => (b.innings || 1) === 1);
    const innings2Balls = allBalls.filter((b) => (b.innings || 1) === 2);
    const recentBalls = allBalls.slice(-12);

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
      totalDeliveriesRecorded: allBalls.length,
      innings1Stats: {
        battingTeam: match.team1,
        bowlingTeam: match.team2,
        ...buildInningsSummaryStats(innings1Balls),
      },
      innings2Stats:
        innings2Balls.length > 0
          ? {
              battingTeam: match.team2,
              bowlingTeam: match.team1,
              ...buildInningsSummaryStats(innings2Balls),
            }
          : null,
      inningsSummaries: (match.inningsSummaries || []).map((s) => ({
        innings: s.innings,
        team: s.team,
        scoreText: s.scoreText,
        summary: s.summary,
        highlights: s.highlights,
      })),
      recentDeliveries: recentBalls.map((ball) => ({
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
