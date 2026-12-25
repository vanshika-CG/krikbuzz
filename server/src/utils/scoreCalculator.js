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

// Aggregate full batting, bowling, extras, boundary, and per-over stats from stored balls
export const buildInningsSummaryStats = (balls = []) => {
  const score = calculateScore(balls);
  const battersMap = new Map();
  const bowlersMap = new Map();
  const oversMap = new Map();

  let fours = 0;
  let sixes = 0;
  let dots = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;
  let totalExtras = 0;

  for (const ball of balls) {
    const bRuns = Number(
      ball.batsmanRuns ?? (ball.extraType === "none" ? ball.runs : 0) ?? 0
    );
    const ex = Number(ball.extras || 0);
    const totalRuns = Number(ball.runs || 0);

    totalExtras += ex;
    if (bRuns === 4 && !ball.wicket) fours += 1;
    if (bRuns === 6 && !ball.wicket) sixes += 1;
    if (totalRuns === 0 && ball.legal !== false && !ball.wicket) dots += 1;

    if (ball.extraType === "wide") wides += ex || 1;
    if (ball.extraType === "no-ball") noBalls += ex || 1;
    if (ball.extraType === "bye") byes += ex || 1;
    if (ball.extraType === "leg-bye") legByes += ex || 1;

    if (ball.batter) {
      if (!battersMap.has(ball.batter)) {
        battersMap.set(ball.batter, {
          name: ball.batter,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          out: false,
          dismissal: "not out",
        });
      }
      const batter = battersMap.get(ball.batter);
      batter.runs += bRuns;
      if (ball.extraType !== "wide") batter.balls += 1;
      if (bRuns === 4 && !ball.wicket) batter.fours += 1;
      if (bRuns === 6 && !ball.wicket) batter.sixes += 1;
      if (ball.wicket) {
        batter.out = true;
        const type = ball.dismissalType || "out";
        batter.dismissal =
          ball.bowler && type !== "run out" ? `${type} b ${ball.bowler}` : type;
      }
    }

    if (ball.bowler) {
      if (!bowlersMap.has(ball.bowler)) {
        bowlersMap.set(ball.bowler, {
          name: ball.bowler,
          legalBalls: 0,
          runs: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
        });
      }
      const bowler = bowlersMap.get(ball.bowler);
      const conceded =
        ball.extraType === "bye" || ball.extraType === "leg-bye"
          ? 0
          : totalRuns;
      bowler.runs += conceded;
      if (ball.legal !== false) bowler.legalBalls += 1;
      if (ball.wicket && ball.dismissalType !== "run out") bowler.wickets += 1;
      if (ball.extraType === "wide") bowler.wides += 1;
      if (ball.extraType === "no-ball") bowler.noBalls += 1;
    }

    const overNum = Number(ball.over || 1);
    if (!oversMap.has(overNum)) {
      oversMap.set(overNum, { over: overNum, runs: 0, wickets: 0 });
    }
    const overEntry = oversMap.get(overNum);
    overEntry.runs += totalRuns;
    if (ball.wicket) overEntry.wickets += 1;
  }

  const batters = Array.from(battersMap.values())
    .map((b) => ({
      ...b,
      strikeRate:
        b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls);

  const bowlers = Array.from(bowlersMap.values())
    .map((bw) => ({
      name: bw.name,
      overs: `${Math.floor(bw.legalBalls / 6)}.${bw.legalBalls % 6}`,
      runs: bw.runs,
      wickets: bw.wickets,
      wides: bw.wides,
      noBalls: bw.noBalls,
      economy:
        bw.legalBalls > 0
          ? Number((bw.runs / (bw.legalBalls / 6)).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);

  const overTotals = Array.from(oversMap.values()).sort(
    (a, b) => a.over - b.over
  );

  const topScorer = batters.length > 0 ? batters[0] : null;
  const topBowler =
    bowlers.length > 0 && bowlers[0].wickets > 0 ? bowlers[0] : null;

  return {
    score,
    boundaries: { fours, sixes, dots },
    extras: { total: totalExtras, wides, noBalls, byes, legByes },
    topScorer,
    topBowler,
    batters,
    bowlers,
    overTotals,
  };
};