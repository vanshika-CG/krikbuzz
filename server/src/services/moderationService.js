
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

export const moderateMessage = async (message) => {
  const client = getGeminiClient();

  const response = await client.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: `
      Moderate this message for hate speech, threats,
      harassment and abusive language.

      Message: ${JSON.stringify(message)}

      Reply with only SAFE or UNSAFE.
    `
  });

  const result = response.text?.trim().toUpperCase();

  if (result === "SAFE") {
    return { allowed: true, reason: null };
  }

  if (result === "UNSAFE") {
    return {
      allowed: false,
      reason: "Inappropriate content"
    };
  }

  throw new Error("Invalid moderation response");
};
