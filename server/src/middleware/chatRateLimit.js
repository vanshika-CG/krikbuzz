const userMessages = new Map();

const WINDOW_MS = 10 * 1000;
const MAX_MESSAGES = 5;

export const chatRateLimit = (req, res, next) => {
  const userId = req.user._id.toString();
  const matchId = req.params.id;
  const key = `${matchId}:${userId}`;

  const now = Date.now();

  const timestamps = (userMessages.get(key) || [])
    .filter((time) => now - time < WINDOW_MS);

  if (timestamps.length >= MAX_MESSAGES) {
    return res.status(429).json({
      message: "Too many messages. Please wait before sending again."
    });
  }

  timestamps.push(now);
  userMessages.set(key, timestamps);

  next();
};