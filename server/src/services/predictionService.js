import Prediction from "../models/Prediction.js";
import Ball from "../models/Ball.js";

export const getBucket = (runs) => {
  if (runs <= 5) return "0-5";

  if (runs <= 10) return "6-10";

  return "11+";
};

export const getPoints = (predicted, actual) => {
  const buckets = ["0-5", "6-10", "11+"];

  if (predicted === actual) {
    return 10;
  }

  const predictedIndex = buckets.indexOf(predicted);

  const actualIndex = buckets.indexOf(actual);

  if (Math.abs(predictedIndex - actualIndex) === 1) {
    return 3;
  }

  return 0;
};

export const scorePredictions = async (matchId, innings, over) => {
  // Calculate actual runs in this over.
  const balls = await Ball.find({
    matchId,
    innings,
    over,
  });

  if (balls.length === 0) {
    return null;
  }

  const totalRuns = balls.reduce((sum, ball) => sum + ball.runs, 0);

  const actualBucket = getBucket(totalRuns);

  const predictions = await Prediction.find({
    matchId,
    innings,
    over,
    scored: false,
  });

  for (const prediction of predictions) {
    const points = getPoints(prediction.bucket, actualBucket);

    // Atomic update prevents scoring twice.
    await Prediction.updateOne(
      {
        _id: prediction._id,
        scored: false,
      },
      {
        $set: {
          points,
          scored: true,
        },
      }
    );
  }

  console.log(
    `Over ${over} (Innings ${innings}) scored. Runs: ${totalRuns}, Bucket: ${actualBucket}`
  );

  return {
    innings,
    over,
    totalRuns,
    actualBucket,
    scoredCount: predictions.length,
  };
};
