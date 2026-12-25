import { z } from "zod";

export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const firstIssue = result.error.issues?.[0];
    return res.status(400).json({
      message: firstIssue?.message || "Invalid request data",
      errors: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  req.body = result.data;
  next();
};

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(128, "Password is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
});

export const createMatchSchema = z
  .object({
    matchId: z
      .string()
      .trim()
      .min(2, "Match ID must be at least 2 characters")
      .max(60, "Match ID is too long")
      .regex(
        /^[a-zA-Z0-9_-]+$/,
        "Match ID may only contain letters, numbers, hyphens, and underscores"
      ),
    team1: z.string().trim().min(1, "Team 1 is required").max(50),
    team2: z.string().trim().min(1, "Team 2 is required").max(50),
    maxOvers: z.coerce
      .number()
      .int("Max overs must be a whole number")
      .min(1, "Max overs must be at least 1")
      .max(50, "Max overs cannot exceed 50")
      .optional()
      .default(20),
    scheduledAt: z
      .union([z.string().trim().min(1), z.null()])
      .optional()
      .transform((val) => (val ? new Date(val) : null))
      .refine((val) => val === null || !Number.isNaN(val.getTime()), {
        message: "Scheduled date/time is invalid.",
      }),
    venue: z.string().trim().max(80).nullable().optional(),
  })
  .refine((data) => data.team1.toLowerCase() !== data.team2.toLowerCase(), {
    message: "Both teams cannot be the same.",
    path: ["team2"],
  });

export const updateMatchStatusSchema = z.object({
  status: z.enum(["scheduled", "live", "completed", "cancelled"]),
  result: z.string().trim().max(160).nullable().optional(),
});

export const simulatorStartSchema = z.object({
  intervalMs: z.coerce.number().int().min(1000).max(30000).optional().default(2500),
});

export const predictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(50),
  bucket: z.enum(["0-5", "6-10", "11+"]),
});

export const chatMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message must contain 1 to 500 characters")
    .max(500, "Message must contain 1 to 500 characters"),
});

export const askMatchSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Question must contain 1 to 300 characters")
    .max(300, "Question must contain 1 to 300 characters"),
});
