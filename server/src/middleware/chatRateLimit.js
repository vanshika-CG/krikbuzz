import { getRedisClient } from "../sockets/socketHandler.js";

const fallbackUserMessages = new Map();

const WINDOW_MS = 10 * 1000;
const MAX_MESSAGES = 5;

const inMemoryCheck = (key) => {
  const now = Date.now();
  const timestamps = (fallbackUserMessages.get(key) || []).filter(
    (time) => now - time < WINDOW_MS
  );

  if (timestamps.length >= MAX_MESSAGES) {
    return false;
  }

  timestamps.push(now);
  fallbackUserMessages.set(key, timestamps);
  return true;
};

export const chatRateLimit = async (req, res, next) => {
  const userId = req.user._id.toString();
  const matchId = req.params.id;
  const key = `ratelimit:chat:${matchId}:${userId}`;

  try {
    const redis = getRedisClient();

    if (redis?.isReady) {
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.pExpire(key, WINDOW_MS);
      }
      if (count > MAX_MESSAGES) {
        return res.status(429).json({
          message: "Too many messages. Please wait before sending again.",
        });
      }
      return next();
    }
  } catch (error) {
    console.error("Redis chat rate-limit fallback:", error.message);
  }

  if (!inMemoryCheck(key)) {
    return res.status(429).json({
      message: "Too many messages. Please wait before sending again.",
    });
  }

  return next();
};
