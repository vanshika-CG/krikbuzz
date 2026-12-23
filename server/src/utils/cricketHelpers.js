// Pure helper for cricket roster generation and realistic ball outcome rules

const DEFAULT_ROSTERS = {
  india: [
    "R. Sharma", "Y. Jaiswal", "V. Kohli", "S. Yadav", "R. Pant",
    "H. Pandya", "R. Jadeja", "A. Patel", "J. Bumrah", "M. Siraj", "A. Singh",
  ],
  australia: [
    "T. Head", "M. Marsh", "S. Smith", "G. Maxwell", "J. Inglis",
    "M. Stoinis", "T. David", "P. Cummins", "M. Starc", "A. Zampa", "J. Hazlewood",
  ],
  england: [
    "P. Salt", "J. Buttler", "W. Jacks", "H. Brook", "L. Livingstone",
    "M. Ali", "S. Curran", "C. Woakes", "J. Archer", "A. Rashid", "M. Wood",
  ],
  pakistan: [
    "M. Rizwan", "B. Azam", "F. Zaman", "S. Ayub", "I. Ahmed",
    "S. Khan", "I. Wasim", "S. Afridi", "N. Shah", "H. Rauf", "A. Ahmed",
  ],
  "south africa": [
    "Q. de Kock", "R. Hendricks", "A. Markram", "H. Klaasen", "D. Miller",
    "T. Stubbs", "M. Jansen", "K. Maharaj", "K. Rabada", "A. Nortje", "T. Shamsi",
  ],
  "new zealand": [
    "D. Conway", "F. Allen", "K. Williamson", "D. Mitchell", "G. Phillips",
    "M. Chapman", "M. Santner", "T. Southee", "T. Boult", "L. Ferguson", "I. Sodhi",
  ],
};

export const getTeamPlayers = (teamName = "Team") => {
  const key = String(teamName).trim().toLowerCase();
  if (DEFAULT_ROSTERS[key]) return DEFAULT_ROSTERS[key];

  const prefix = String(teamName)
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("")
    .slice(0, 3) || "TM";

  return Array.from({ length: 11 }, (_, idx) => `${prefix} Player ${idx + 1}`);
};

export const getBowlersForTeam = (teamName = "Team") => {
  const players = getTeamPlayers(teamName);
  return players.slice(6); // 5 bowlers
};

const DISMISSAL_TYPES = ["bowled", "caught", "lbw", "caught", "run out", "stumped"];

const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

// Pure outcome generator enforcing valid cricket rules (e.g. wide/bye never add batsman runs)
export const rollBallOutcome = () => {
  const outcome = Math.random();
  const extraChance = Math.random();

  let batsmanRuns = 0;
  let extras = 0;
  let extraType = "none";
  let legal = true;
  let wicket = false;
  let dismissalType = null;

  if (outcome < 0.045) {
    wicket = true;
    dismissalType = DISMISSAL_TYPES[randomInt(0, DISMISSAL_TYPES.length - 1)];
  } else if (outcome < 0.30) {
    batsmanRuns = 0;
  } else if (outcome < 0.56) {
    batsmanRuns = 1;
  } else if (outcome < 0.72) {
    batsmanRuns = 2;
  } else if (outcome < 0.79) {
    batsmanRuns = 3;
  } else if (outcome < 0.93) {
    batsmanRuns = 4;
  } else {
    batsmanRuns = 6;
  }

  if (extraChance < 0.03) {
    extraType = "wide";
    extras = 1;
    batsmanRuns = 0;
    legal = false;
  } else if (extraChance < 0.05) {
    extraType = "no-ball";
    extras = 1;
    legal = false;
  } else if (extraChance < 0.07) {
    extraType = "bye";
    extras = randomInt(1, 2);
    batsmanRuns = 0;
    legal = true;
  } else if (extraChance < 0.085) {
    extraType = "leg-bye";
    extras = randomInt(1, 2);
    batsmanRuns = 0;
    legal = true;
  }

  if (!legal || extraType === "bye" || extraType === "leg-bye") {
    wicket = false;
    dismissalType = null;
  }

  return {
    batsmanRuns,
    extras,
    extraType,
    legal,
    wicket,
    dismissalType,
    totalRuns: batsmanRuns + extras,
  };
};
