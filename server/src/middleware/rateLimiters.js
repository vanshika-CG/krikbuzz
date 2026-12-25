import { rateLimit, ipKeyGenerator } from "express-rate-limit";

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again shortly.",
  },
});

export const askRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user?._id
      ? `ask:${req.user._id}`
      : `ask-ip:${ipKeyGenerator(req.ip)}`,
  message: {
    message: "Too many Ask Match questions. Please wait a minute and try again.",
  },
});
