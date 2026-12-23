import { GoogleGenAI } from "@google/genai";

let ai;

const getGeminiClient = () => {
  if (ai) return ai;

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from .env");
  }

  ai = new GoogleGenAI({ apiKey });

  return ai;
};

// Normalize LLM output such as "SAFE.", "safe\n", "**SAFE**" into SAFE | UNSAFE | null
export const parseModerationVerdict = (rawText) => {
  if (typeof rawText !== "string") return null;

  const cleaned = rawText
    .toUpperCase()
    .replace(/[^A-Z]/g, " ")
    .trim()
    .split(/\s+/)[0];

  if (cleaned === "SAFE") return "SAFE";
  if (cleaned === "UNSAFE") return "UNSAFE";
  return null;
};

export const moderateMessage = async (message) => {
  const client = getGeminiClient();

  const response = await client.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: `
      Moderate this message for hate speech, threats,
      harassment and abusive language.

      Message: ${JSON.stringify(message)}

      Reply with only one word: SAFE or UNSAFE.
    `,
  });

  const verdict = parseModerationVerdict(response.text);

  if (verdict === "SAFE") {
    return { allowed: true, reason: null };
  }

  if (verdict === "UNSAFE") {
    return {
      allowed: false,
      reason: "Inappropriate content",
    };
  }

  throw new Error("Invalid moderation response");
};
