import mongoose from "mongoose";

import Prediction from "../models/Prediction.js";
import Match from "../models/Match.js";

export const createPrediction = async (req, res) => {
  const { innings, over, bucket } = req.body;

  const { id } = req.params;

  const allowedBuckets = ["0-5", "6-10", "11+"];

  if (
    !Number.isInteger(innings) ||
    !Number.isInteger(over) ||
    innings < 1 ||
    over < 1 ||
    !allowedBuckets.includes(bucket)
  ) {
    return res.status(400).json({
      message: "Invalid prediction details"
    });
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const match = await Match.findOne({
        matchId: id,
        status: "live",
        innings
      }).session(session);

      if (!match) {
        throw new Error("MATCH_NOT_FOUND");
      }

      // During an active over, predict the next over.
      // Before an over starts, predict that over.
      const currentKey = `${innings}:${match.currentOver}`;

      const overAlreadyStarted =
        match.startedOvers.includes(currentKey);

      const targetOver = overAlreadyStarted
        ? match.currentOver + 1
        : match.currentOver;

      if (over !== targetOver) {
        throw new Error("OVER_NOT_OPEN");
      }

      // Atomically compete with the simulator's over-start update.
      const lockedMatch = await Match.findOneAndUpdate(
        {
          matchId: id,
          status: "live",
          innings,
          startedOvers: {
            $ne: `${innings}:${over}`
          }
        },
        {
          $inc: {
            predictionLockVersion: 1
          }
        },
        {
          new: true,
          session
        }
      );

      if (!lockedMatch) {
        throw new Error("OVER_LOCKED");
      }

      const [prediction] = await Prediction.create(
        [
          {
            matchId: id,
            userId: req.user._id,
            innings,
            over,
            bucket
          }
        ],
        { session }
      );

      result = prediction;
    });

    return res.status(201).json({
      message: "Prediction submitted successfully",
      prediction: result
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You have already predicted for this over"
      });
    }

    const messages = {
      MATCH_NOT_FOUND: [404, "Live match not found"],
      OVER_NOT_OPEN: [400, "This over is not open for predictions"],
      OVER_LOCKED: [409, "Predictions are locked for this over"]
    };

    const mapped = messages[error.message];

    return res.status(mapped?.[0] || 500).json({
      message: mapped?.[1] || error.message
    });
  } finally {
    await session.endSession();
  }
};

export const getLeaderboard = async (req, res) => {
  try {
    const leaderboard = await Prediction.aggregate([
      {
        $match: {
          matchId: req.params.id,
          scored: true
        }
      },
      {
        $group: {
          _id: "$userId",
          totalPoints: {
            $sum: "$points"
          },
          correctPredictions: {
            $sum: {
              $cond: [
                { $eq: ["$points", 10] },
                1,
                0
              ]
            }
          },
          totalPredictions: {
            $sum: 1
          }
        }
      },
      {
        $sort: {
          totalPoints: -1,
          correctPredictions: -1
        }
      },
      {
        $limit: 50
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user"
        }
      },
      {
        $unwind: "$user"
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          name: "$user.name",
          totalPoints: 1,
          correctPredictions: 1,
          totalPredictions: 1
        }
      }
    ]);

    res.json({
      leaderboard
    });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};