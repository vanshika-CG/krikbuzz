
import Ball from "../models/Ball.js";
import Match from "../models/Match.js";
import { generateBallCommentary } from "./aiService.js";
import { broadcastCommentary } from "../sockets/socketHandler.js";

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
