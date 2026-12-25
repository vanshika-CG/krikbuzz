import { Server } from "socket.io";
import { WebSocketServer } from "ws";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";

let io;
let wss;

let redisPub;
let redisSub;
let redisWsSub;

const WS_CHANNEL = "krikbuzz:ws";
const nativeRooms = new Map(); // matchId -> Set<{ ws, replaying, pending, lastSeq }>

const sendJson = (ws, payload) => {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
};

const addNativeClient = (matchId, state) => {
  if (!nativeRooms.has(matchId)) {
    nativeRooms.set(matchId, new Set());
  }
  nativeRooms.get(matchId).add(state);
};

const removeNativeClient = (matchId, state) => {
  const room = nativeRooms.get(matchId);
  if (!room) return;
  room.delete(state);
  if (room.size === 0) {
    nativeRooms.delete(matchId);
  }
};

const deliverToLocalNativeWs = (matchId, payload) => {
  const room = nativeRooms.get(matchId);
  if (!room || room.size === 0) return;

  for (const client of room) {
    if (client.ws.readyState !== 1) continue;

    if (payload.type === "ball") {
      if (client.replaying) {
        client.pending.push(payload);
        continue;
      }
      if (Number(payload.seq) > (client.lastSeq || 0)) {
        sendJson(client.ws, payload);
        client.lastSeq = Number(payload.seq);
      }
    } else {
      sendJson(client.ws, payload);
    }
  }
};

const publishNativeWs = (matchId, payload) => {
  if (redisPub?.isReady) {
    redisPub
      .publish(WS_CHANNEL, JSON.stringify({ matchId, payload }))
      .catch((err) => console.error("Redis WS publish error:", err.message));
  } else {
    deliverToLocalNativeWs(matchId, payload);
  }
};

export const getRedisClient = () => redisPub;

export const initializeSocket = async (server) => {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    throw new Error("REDIS_URL is missing from .env");
  }

  // Create Redis publisher and subscriber
  redisPub = createClient({ url: redisUrl });
  redisSub = redisPub.duplicate();
  redisWsSub = redisPub.duplicate();

  redisPub.on("error", (err) => {
    console.error("Redis Publisher Error:", err.message);
  });

  redisSub.on("error", (err) => {
    console.error("Redis Subscriber Error:", err.message);
  });

  redisWsSub.on("error", (err) => {
    console.error("Redis WS Subscriber Error:", err.message);
  });

  // Connect all Redis clients
  await Promise.all([
    redisPub.connect(),
    redisSub.connect(),
    redisWsSub.connect(),
  ]);

  await redisWsSub.subscribe(WS_CHANNEL, (raw) => {
    try {
      const { matchId, payload } = JSON.parse(raw);
      if (matchId && payload) {
        deliverToLocalNativeWs(matchId, payload);
      }
    } catch (err) {
      console.error("Redis WS message parse error:", err.message);
    }
  });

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

  // Native WebSocket endpoint at /ws?matchId=<id>&since=<seq>
  wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    try {
      const parsedUrl = new URL(req.url || "/", "http://localhost");
      if (parsedUrl.pathname !== "/ws") {
        return; // Let Socket.IO handle /socket.io/
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", async (ws, req) => {
    let matchId;
    let clientState = null;

    try {
      const parsedUrl = new URL(req.url || "/", "http://localhost");
      matchId = parsedUrl.searchParams.get("matchId");
      const sinceRaw = parsedUrl.searchParams.get("since") ?? "0";
      const lastSeq = Number(sinceRaw);

      if (
        typeof matchId !== "string" ||
        !matchId ||
        !Number.isSafeInteger(lastSeq) ||
        lastSeq < 0
      ) {
        ws.close(1008, "Invalid matchId or since parameter");
        return;
      }

      const match = await Match.findOne({ matchId }).select("matchId").lean();
      if (!match) {
        ws.close(1008, "Match not found");
        return;
      }

      clientState = {
        ws,
        replaying: true,
        pending: [],
        lastSeq,
      };
      addNativeClient(matchId, clientState);

      ws.on("close", () => removeNativeClient(matchId, clientState));
      ws.on("error", () => removeNativeClient(matchId, clientState));

      const missedBalls = await Ball.find({
        matchId,
        seq: { $gt: lastSeq },
      })
        .sort({ seq: 1 })
        .lean();

      let lastDelivered = lastSeq;
      for (const ball of missedBalls) {
        sendJson(ws, { type: "ball", ...ball });
        lastDelivered = Number(ball.seq);
      }

      const pending = clientState.pending.sort((a, b) => a.seq - b.seq);
      for (const ball of pending) {
        if (Number(ball.seq) > lastDelivered) {
          sendJson(ws, ball);
          lastDelivered = Number(ball.seq);
        }
      }

      clientState.pending = [];
      clientState.lastSeq = lastDelivered;
      clientState.replaying = false;

      sendJson(ws, { type: "replay-complete", lastSeq: lastDelivered });
    } catch (error) {
      console.error("Native WS connection error:", error.message);
      if (matchId && clientState) {
        removeNativeClient(matchId, clientState);
      }
      ws.close(1011, "Internal server error");
    }
  });

  return io;
};

// Broadcast live cricket balls.
export const broadcastBall = async (matchId, ball) => {
  const payload = {
    type: "ball",
    ...ball,
  };

  publishNativeWs(matchId, payload);

  if (!io) return;

  const room = `match:${matchId}`;

  const clients = await io.in(room).fetchSockets();

  for (const client of clients) {
    if (client.data.replaying) {
      client.data.pending.push(ball);
      continue;
    }

    if (ball.seq > (client.data.lastSeq || 0)) {
      client.emit("ball", payload);

      client.data.lastSeq = ball.seq;
    }
  }
};

// Broadcast approved chat messages.
export const broadcastChat = (matchId, message) => {
  const payload = {
    type: "chat",
    ...message,
  };

  publishNativeWs(matchId, payload);

  if (!io) return;

  io.to(`match:${matchId}`).emit("chat", payload);
};

export const broadcastCommentary = (matchId, data) => {
  const payload = {
    type: "commentary",
    ...data,
  };

  publishNativeWs(matchId, payload);

  if (!io) return;

  io.to(`match:${matchId}`).emit("commentary", payload);
};

// Broadcast match metadata / innings switch / status changes.
export const broadcastMatchUpdate = (matchId, matchSummary) => {
  const payload = {
    type: "match-updated",
    matchId,
    ...matchSummary,
  };

  publishNativeWs(matchId, payload);

  if (!io) return;

  io.to(`match:${matchId}`).emit("match-updated", payload);
};

// Broadcast when predictions for an over finish scoring.
export const broadcastOverScored = (matchId, payload) => {
  const message = {
    type: "over-scored",
    matchId,
    ...payload,
  };

  publishNativeWs(matchId, message);

  if (!io) return;

  io.to(`match:${matchId}`).emit("over-scored", message);
};

// Broadcast AI innings summary with 3 highlights when an innings concludes.
export const broadcastInningsSummary = (matchId, summary) => {
  const message = {
    type: "innings-summary",
    matchId,
    summary,
  };

  publishNativeWs(matchId, message);

  if (!io) return;

  io.to(`match:${matchId}`).emit("innings-summary", message);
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
