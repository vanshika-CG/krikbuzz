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
