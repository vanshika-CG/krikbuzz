export const calculateScore = (balls) => {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    runs += ball.runs;

    if (ball.wicket) {
      wickets++;
    }

    if (ball.legal) {
      legalBalls++;
    }
  }

  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;

  const overs = `${completedOvers}.${remainingBalls}`;

  const runRate =
    legalBalls === 0
      ? 0
      : Number((runs / (legalBalls / 6)).toFixed(2));

  return {
    runs,
    wickets,
    overs,
    legalBalls,
    runRate
  };
};