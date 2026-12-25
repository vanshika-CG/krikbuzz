import { Server } from "socket.io";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";

let io;

let redisPub;
let redisSub;

export const getRedisClient = () => redisPub;

export const initializeSocket = async (server) => {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    throw new Error("REDIS_URL is missing from .env");
  }

  // Create Redis publisher and subscriber
  redisPub = createClient({ url: redisUrl });
  redisSub = redisPub.duplicate();

  redisPub.on("error", (err) => {
    console.error("Redis Publisher Error:", err.message);
  });

  redisSub.on("error", (err) => {
    console.error("Redis Subscriber Error:", err.message);
  });

  // Connect both Redis clients
  await Promise.all([redisPub.connect(), redisSub.connect()]);

  console.log("Redis Publisher connected");
  console.log("Redis Subscriber connected");

  // Initialize Socket.IO
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  // Enable Redis adapter
  io.adapter(createAdapter(redisPub, redisSub));

  io.on("connection", async (socket) => {
    try {
      const { matchId, since = "0" } = socket.handshake.query;
      const lastSeq = Number(since);

      if (
        typeof matchId !== "string" ||
        !Number.isSafeInteger(lastSeq) ||
        lastSeq < 0
      ) {
        socket.disconnect();
        return;
      }

      const match = await Match.findOne({ matchId });

      if (!match) {
        socket.disconnect();
        return;
      }

      const room = `match:${matchId}`;
      await socket.join(room);

      socket.data.replaying = true;
      socket.data.pending = [];

      const missedBalls = await Ball.find({
        matchId,
        seq: { $gt: lastSeq },
      }).sort({ seq: 1 });

      let lastDelivered = lastSeq;

      for (const ball of missedBalls) {
        socket.emit("ball", {
          type: "ball",
          ...ball.toObject(),
        });

        lastDelivered = ball.seq;
      }

      const pending = socket.data.pending.sort((a, b) => a.seq - b.seq);

      for (const ball of pending) {
        if (ball.seq > lastDelivered) {
          socket.emit("ball", {
            type: "ball",
            ...ball,
          });

          lastDelivered = ball.seq;
        }
      }

      socket.data.pending = [];
      socket.data.lastSeq = lastDelivered;
      socket.data.replaying = false;

      socket.emit("replay-complete", {
        lastSeq: lastDelivered,
      });

      console.log(`Fan connected to ${matchId}, last seq: ${lastDelivered}`);
    } catch (error) {
      console.error("Socket connection error:", error.message);
      socket.disconnect();
    }
  });

  return io;
};

// Broadcast live cricket balls.
export const broadcastBall = async (matchId, ball) => {
  if (!io) return;

  const room = `match:${matchId}`;

  const clients = await io.in(room).fetchSockets();

  for (const client of clients) {
    if (client.data.replaying) {
      client.data.pending.push(ball);
      continue;
    }

    if (ball.seq > (client.data.lastSeq || 0)) {
      client.emit("ball", {
        type: "ball",
        ...ball,
      });

      client.data.lastSeq = ball.seq;
    }
  }
};

// Broadcast approved chat messages.
export const broadcastChat = (matchId, message) => {
  if (!io) return;

  io.to(`match:${matchId}`).emit("chat", {
    type: "chat",
    ...message,
  });
};

export const broadcastCommentary = (matchId, data) => {
  if (!io) return;

  io.to(`match:${matchId}`).emit("commentary", {
    type: "commentary",
    ...data,
  });
};

// Broadcast match metadata / innings switch / status changes.
export const broadcastMatchUpdate = (matchId, matchSummary) => {
  if (!io) return;

  io.to(`match:${matchId}`).emit("match-updated", {
    type: "match-updated",
    matchId,
    ...matchSummary,
  });
};

// Broadcast when predictions for an over finish scoring.
export const broadcastOverScored = (matchId, payload) => {
  if (!io) return;

  io.to(`match:${matchId}`).emit("over-scored", {
    type: "over-scored",
    matchId,
    ...payload,
  });
};

// Broadcast AI innings summary with 3 highlights when an innings concludes.
export const broadcastInningsSummary = (matchId, summary) => {
  if (!io) return;

  io.to(`match:${matchId}`).emit("innings-summary", {
    type: "innings-summary",
    matchId,
    summary,
  });
};

// Acquire distributed simulator lock.
export const acquireSimulationLock = async (matchId, token) => {
  if (!redisPub?.isReady) {
    throw new Error("Redis is not connected");
  }

  const result = await redisPub.set(`simulation:lock:${matchId}`, token, {
    NX: true,
    PX: 60000,
  });

  return result === "OK";
};

// Renew lock only if this server still owns it.
export const renewSimulationLock = async (matchId, token) => {
  if (!redisPub?.isReady) {
    return false;
  }

  const script = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("PEXPIRE", KEYS[1], 60000)
    else
      return 0
    end
  `;

  const result = await redisPub.eval(script, {
    keys: [`simulation:lock:${matchId}`],
    arguments: [token],
  });

  return result === 1;
};

// Release lock only if this server owns it.
export const releaseSimulationLock = async (matchId, token) => {
  if (!redisPub?.isReady) {
    return;
  }

  const script = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("DEL", KEYS[1])
    else
      return 0
    end
  `;

  await redisPub.eval(script, {
    keys: [`simulation:lock:${matchId}`],
    arguments: [token],
  });
};
