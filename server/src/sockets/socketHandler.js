
import { Server } from "socket.io";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

let io;

export const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:3000",
      methods: ["GET", "POST"]
    }
  });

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
        seq: { $gt: lastSeq }
      }).sort({ seq: 1 });

      let lastDelivered = lastSeq;

      for (const ball of missedBalls) {
        socket.emit("ball", {
          type: "ball",
          ...ball.toObject()
        });

        lastDelivered = ball.seq;
      }

      const pending = socket.data.pending.sort(
        (a, b) => a.seq - b.seq
      );

      for (const ball of pending) {
        if (ball.seq > lastDelivered) {
          socket.emit("ball", {
            type: "ball",
            ...ball
          });

          lastDelivered = ball.seq;
        }
      }

      socket.data.pending = [];
      socket.data.lastSeq = lastDelivered;
      socket.data.replaying = false;

      socket.emit("replay-complete", {
        lastSeq: lastDelivered
      });

      console.log(
        `Fan connected to ${matchId}, last seq: ${lastDelivered}`
      );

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
        ...ball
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
    ...message
  });
};

export const broadcastCommentary = (matchId, data) => {
  if (!io) return;

  io.to(`match:${matchId}`).emit("commentary", {
    type: "commentary",
    ...data
  });
};