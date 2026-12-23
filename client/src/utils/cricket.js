// Cricket domain helpers aligned strictly with backend models & scoring logic

const TEAM_PALETTES = {
  india: { code: "IND", gradient: "from-sky-500 to-blue-700", ring: "ring-sky-400/40" },
  australia: { code: "AUS", gradient: "from-amber-400 to-yellow-600", ring: "ring-amber-400/40" },
  england: { code: "ENG", gradient: "from-rose-500 to-indigo-700", ring: "ring-rose-400/40" },
  pakistan: { code: "PAK", gradient: "from-emerald-500 to-green-800", ring: "ring-emerald-400/40" },
  "south africa": { code: "RSA", gradient: "from-emerald-500 to-amber-500", ring: "ring-emerald-400/40" },
  "new zealand": { code: "NZ", gradient: "from-slate-500 to-slate-800", ring: "ring-slate-400/40" },
  "sri lanka": { code: "SL", gradient: "from-blue-600 to-amber-500", ring: "ring-blue-400/40" },
  "west indies": { code: "WI", gradient: "from-rose-700 to-red-900", ring: "ring-rose-400/40" },
  bangladesh: { code: "BAN", gradient: "from-green-600 to-red-600", ring: "ring-green-400/40" },
  afghanistan: { code: "AFG", gradient: "from-blue-600 to-red-600", ring: "ring-blue-400/40" },
  csk: { code: "CSK", gradient: "from-yellow-400 to-amber-600", ring: "ring-yellow-400/40" },
  mi: { code: "MI", gradient: "from-blue-500 to-indigo-700", ring: "ring-blue-400/40" },
  rcb: { code: "RCB", gradient: "from-red-600 to-slate-900", ring: "ring-red-500/40" },
  kkr: { code: "KKR", gradient: "from-purple-600 to-amber-500", ring: "ring-purple-400/40" },
};

const FALLBACK_GRADIENTS = [
  "from-emerald-500 to-teal-700",
  "from-sky-500 to-indigo-700",
  "from-violet-500 to-fuchsia-700",
  "from-amber-500 to-orange-700",
  "from-cyan-500 to-blue-700",
  "from-rose-500 to-pink-700",
];

export const getTeamMeta = (name = "Team") => {
  const clean = String(name).trim();
  const key = clean.toLowerCase();
  if (TEAM_PALETTES[key]) return TEAM_PALETTES[key];

  const words = clean.split(/\s+/).filter(Boolean);
  const code =
    words.length >= 2
      ? (words[0][0] + words[1][0] + (words[2]?.[0] || "")).toUpperCase()
      : clean.slice(0, 3).toUpperCase() || "TM";

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  const gradient = FALLBACK_GRADIENTS[Math.abs(hash) % FALLBACK_GRADIENTS.length];

  return {
    code,
    gradient,
    ring: "ring-slate-400/30",
  };
};

// Matches server/src/utils/scoreCalculator.js
export const calculateScore = (balls = []) => {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    runs += Number(ball.runs || 0);
    if (ball.wicket) wickets += 1;
    if (ball.legal !== false) legalBalls += 1;
  }

  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;
  const overs = `${completedOvers}.${remainingBalls}`;
  const runRate =
    legalBalls === 0 ? 0 : Number((runs / (legalBalls / 6)).toFixed(2));

  return { runs, wickets, overs, legalBalls, runRate };
};

export const calculateMatchStats = (balls = []) => {
  let fours = 0;
  let sixes = 0;
  let dots = 0;
  let wickets = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;
  let totalExtras = 0;
  let batsmanRunsTotal = 0;

  for (const ball of balls) {
    const bRuns = Number(
      ball.batsmanRuns ?? (ball.extraType === "none" ? ball.runs : 0) ?? 0
    );
    const ex = Number(ball.extras || 0);
    batsmanRunsTotal += bRuns;
    totalExtras += ex;

    if (ball.wicket) wickets += 1;
    if (bRuns === 4 && !ball.wicket) fours += 1;
    if (bRuns === 6 && !ball.wicket) sixes += 1;
    if (Number(ball.runs || 0) === 0 && ball.legal !== false && !ball.wicket) dots += 1;

    if (ball.extraType === "wide") wides += ex || 1;
    if (ball.extraType === "no-ball") noBalls += ex || 1;
    if (ball.extraType === "bye") byes += ex || 1;
    if (ball.extraType === "leg-bye") legByes += ex || 1;
  }

  const totalBalls = balls.length;
  const boundaryRuns = fours * 4 + sixes * 6;
  const totalRuns = batsmanRunsTotal + totalExtras;

  return {
    totalBalls,
    totalRuns,
    wickets,
    fours,
    sixes,
    dots,
    totalExtras,
    wides,
    noBalls,
    byes,
    legByes,
    boundaryRuns,
    boundaryPct: totalRuns > 0 ? Math.round((boundaryRuns / totalRuns) * 100) : 0,
    dotPct: totalBalls > 0 ? Math.round((dots / totalBalls) * 100) : 0,
  };
};

// Build batting & bowling scorecards dynamically from ball-by-ball records
export const calculateScorecards = (balls = []) => {
  const battersMap = new Map();
  const bowlersMap = new Map();

  for (const ball of balls) {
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
      const bRuns = Number(ball.batsmanRuns || 0);
      batter.runs += bRuns;
      if (ball.extraType !== "wide") batter.balls += 1;
      if (bRuns === 4) batter.fours += 1;
      if (bRuns === 6) batter.sixes += 1;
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
          : Number(ball.runs || 0);
      bowler.runs += conceded;
      if (ball.legal !== false) bowler.legalBalls += 1;
      if (ball.wicket && ball.dismissalType !== "run out") bowler.wickets += 1;
      if (ball.extraType === "wide") bowler.wides += 1;
      if (ball.extraType === "no-ball") bowler.noBalls += 1;
    }
  }

  const batters = Array.from(battersMap.values()).map((b) => ({
    ...b,
    strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
  }));

  const bowlers = Array.from(bowlersMap.values()).map((bw) => {
    const overs = `${Math.floor(bw.legalBalls / 6)}.${bw.legalBalls % 6}`;
    const economy =
      bw.legalBalls > 0
        ? Number((bw.runs / (bw.legalBalls / 6)).toFixed(2))
        : 0;
    return { ...bw, overs, economy };
  });

  return { batters, bowlers };
};

export const getBallDisplay = (ball) => {
  if (!ball) return { label: "•", tone: "dot", extraTag: "" };

  const runs = Number(ball.runs ?? 0);
  const extraType = ball.extraType || "none";

  let extraTag = "";
  if (extraType === "wide") extraTag = "WD";
  else if (extraType === "no-ball") extraTag = "NB";
  else if (extraType === "bye") extraTag = "B";
  else if (extraType === "leg-bye") extraTag = "LB";

  if (ball.wicket) {
    return { label: "W", tone: "wicket", extraTag };
  }
  if (extraType === "wide") {
    return { label: runs > 1 ? `${runs}Wd` : "Wd", tone: "extra", extraTag: "WIDE" };
  }
  if (extraType === "no-ball") {
    return { label: runs > 1 ? `${runs}Nb` : "Nb", tone: "extra", extraTag: "NO BALL" };
  }
  if (ball.batsmanRuns === 6 || (extraType === "none" && runs === 6)) {
    return { label: "6", tone: "six", extraTag };
  }
  if (ball.batsmanRuns === 4 || (extraType === "none" && runs === 4)) {
    return { label: "4", tone: "four", extraTag };
  }
  if (runs === 0) {
    return { label: "0", tone: "dot", extraTag };
  }
  return {
    label:
      extraType === "bye"
        ? `${runs}B`
        : extraType === "leg-bye"
        ? `${runs}Lb`
        : String(runs),
    tone: extraType !== "none" ? "extra" : "run",
    extraTag:
      extraType === "bye"
        ? "BYE"
        : extraType === "leg-bye"
        ? "LEG BYE"
        : "",
  };
};

export const getBucket = (runs) => {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
};

export const groupBallsByOver = (balls = []) => {
  const map = new Map();
  for (const ball of balls) {
    const key = `${ball.innings || 1}:${ball.over}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        innings: ball.innings || 1,
        over: ball.over,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        balls: [],
      });
    }
    const group = map.get(key);
    group.runs += Number(ball.runs || 0);
    if (ball.wicket) group.wickets += 1;
    if (ball.legal !== false) group.legalBalls += 1;
    group.balls.push(ball);
  }

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      bucket: getBucket(group.runs),
      complete: group.legalBalls >= 6,
    }))
    .sort((a, b) => a.innings - b.innings || a.over - b.over);
};

// Mirrors backend predictionController.js rule strictly
export const getPredictionWindow = (match, balls = []) => {
  if (!match)
    return { targetOver: 1, overAlreadyStarted: false, currentOver: 1, innings: 1 };

  const innings = match.innings || 1;
  const currentOver = Math.max(1, match.currentOver || 1);
  const currentKey = `${innings}:${currentOver}`;

  const startedFromMatch = Array.isArray(match.startedOvers)
    ? match.startedOvers.includes(currentKey)
    : false;
  const startedFromBalls = balls.some(
    (b) => (b.innings || 1) === innings && b.over === currentOver
  );

  const overAlreadyStarted = startedFromMatch || startedFromBalls;
  const targetOver = overAlreadyStarted ? currentOver + 1 : currentOver;

  return {
    innings,
    currentOver,
    overAlreadyStarted,
    targetOver,
  };
};

export const formatTime = (isoString) => {
  if (!isoString) return "";
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

// Zero-asset Web Audio cue for live wickets & sixes
export const playMatchSound = (type = "six") => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "wicket") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start();
      osc.stop(ctx.currentTime + 0.42);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.22);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch {
    // browser may block autoplay audio
  }
};
