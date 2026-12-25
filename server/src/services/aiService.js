import { GoogleGenAI } from "@google/genai";

let ai;

const getAI = () => {
  if (ai) return ai;

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });

  return ai;
};

export const generateBallCommentary = async (ball, match) => {
  const response = await getAI().models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: `
      You are a professional cricket commentator.

      Generate one short, exciting cricket commentary sentence.

      Match: ${match.team1} vs ${match.team2}
      Innings: ${ball.innings}
      Over: ${ball.over}.${ball.ball}
      Batter: ${ball.batter || "Not provided"}
      Bowler: ${ball.bowler || "Not provided"}
      Runs on delivery: ${ball.runs}
      Batsman runs: ${ball.batsmanRuns}
      Extras: ${ball.extras}
      Extra type: ${ball.extraType}
      Wicket: ${ball.wicket}
      Dismissal type: ${ball.dismissalType || "none"}

      Rules:
      - Use only the supplied facts.
      - Do not invent player names or match statistics not listed above.
      - Keep commentary under 25 words.
    `,
  });

  return response.text?.trim() || "Delivery completed.";
};

export const generateMatchAnswer = async (question, matchContext) => {
  const response = await getAI().models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: `
      You are Krikbuzz's Ask Match assistant.

      Answer the user's question using ONLY the match data below.

      Match data:
      ${JSON.stringify(matchContext)}

      User question:
      ${question}

      Rules:
      1. Never invent statistics, players, events or scores.
      2. If the supplied data does not contain enough information,
         reply exactly: INSUFFICIENT_DATA
      3. Keep answers concise.
      4. Do not use outside cricket knowledge to answer match-specific questions.
    `,
  });

  return response.text?.trim() || "INSUFFICIENT_DATA";
};

// Pure helper to safely parse JSON innings summary from LLM output
export const parseInningsSummaryResponse = (rawText) => {
  if (typeof rawText !== "string" || !rawText.trim()) return null;

  const stripped = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(stripped);
    if (
      typeof parsed?.summary === "string" &&
      parsed.summary.trim() &&
      Array.isArray(parsed?.highlights)
    ) {
      const highlights = parsed.highlights
        .map((h) => String(h || "").trim())
        .filter(Boolean)
        .slice(0, 3);
      if (highlights.length === 3) {
        return {
          summary: parsed.summary.trim(),
          highlights,
        };
      }
    }
  } catch {
    return null;
  }

  return null;
};

// Deterministic grounded fallback if LLM is unavailable or returns invalid JSON
export const buildFallbackInningsSummary = (team, innings, stats) => {
  const { score, topScorer, topBowler, boundaries, extras } = stats;
  const summary = `${team} finished innings ${innings} at ${score.runs}/${score.wickets} in ${score.overs} overs (RR ${score.runRate}).`;

  const highlights = [
    topScorer
      ? `${topScorer.name} top-scored with ${topScorer.runs} off ${topScorer.balls} balls (${topScorer.fours} fours, ${topScorer.sixes} sixes).`
      : `Team scored ${score.runs} runs at a run rate of ${score.runRate}.`,
    topBowler
      ? `${topBowler.name} led the bowling attack with ${topBowler.wickets} wicket${topBowler.wickets === 1 ? "" : "s"} in ${topBowler.overs} overs.`
      : `${score.wickets} wicket${score.wickets === 1 ? "" : "s"} fell across ${score.overs} overs.`,
    `Innings included ${boundaries.fours} fours, ${boundaries.sixes} sixes, and ${extras.total} extras.`,
  ];

  return { summary, highlights };
};

export const generateInningsSummary = async (match, innings, team, stats) => {
  const fallback = buildFallbackInningsSummary(team, innings, stats);

  try {
    const response = await getAI().models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `
        You are Krikbuzz's cricket analyst.

        Create a concise innings summary and EXACTLY 3 factual highlights
        for ${team} (Innings ${innings}) in ${match.team1} vs ${match.team2}.

        Verified innings stats:
        ${JSON.stringify(stats)}

        Rules:
        1. Use ONLY numbers and player names present in the stats above.
        2. Do NOT invent any event, statistic, or player.
        3. Reply strictly as JSON with shape:
           {"summary": "one short sentence", "highlights": ["point 1", "point 2", "point 3"]}
      `,
    });

    return parseInningsSummaryResponse(response.text) || fallback;
  } catch {
    return fallback;
  }
};
