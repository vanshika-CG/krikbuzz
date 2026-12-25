import express from "express";
import http from "http";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

import connectDB from "./config/db.js";

import User from "./models/User.js";
import Match from "./models/Match.js";
import Ball from "./models/Ball.js";

import chatRoutes from "./routes/chatRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import predictionRoutes from "./routes/predictionRoutes.js";
import pushRoutes from "./routes/pushRoutes.js";
import { getGlobalLeaderboard } from "./controllers/predictionController.js";
import { getTeamPlayers, getBowlersForTeam } from "./utils/cricketHelpers.js";

import { initializeSocket } from "./sockets/socketHandler.js";
import { stopAllSimulators } from "./simulator/ballSimulator.js";
import { reconcileScheduledMatches } from "./controllers/matchController.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

// Middleware
app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

app.use(express.json({ limit: "10kb" }));

// Health API
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
  });
});

// Global leaderboard API
app.get("/api/leaderboard", getGlobalLeaderboard);

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/push", pushRoutes);

// Create demo match if it doesn't exist.
const initializeDemoMatch = async () => {
  const battingSquad = getTeamPlayers("India");
  const bowlingAttack = getBowlersForTeam("Australia");

  await Match.updateOne(
    { matchId: "demo" },
    {
      $setOnInsert: {
        matchId: "demo",
        team1: "India",
        team2: "Australia",
        status: "live",
        innings: 1,
        maxOvers: 20,
        striker: battingSquad[0],
        nonStriker: battingSquad[1],
        bowler: bowlingAttack[0],
        nextBatterIndex: 2,
        currentOver: 1,
        legalBallsInOver: 0,
        nextSeq: 1,
      },
    },
    { upsert: true }
  );

  // Ensure nextSeq is always ahead of any existing balls in the collection
  const latestBall = await Ball.findOne({ matchId: "demo" })
    .sort({ seq: -1 })
    .select("seq")
    .lean();
  const minNextSeq = (latestBall?.seq || 0) + 1;
  await Match.updateOne(
    { matchId: "demo", nextSeq: { $lt: minNextSeq } },
    { $set: { nextSeq: minNextSeq } }
  );

  console.log("Demo match initialized");
};

// Create initial admin account from private environment variables.
const initializeAdmin = async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.log("Admin bootstrap skipped");
    return;
  }

  const email = ADMIN_EMAIL.toLowerCase();

  const existingAdmin = await User.findOne({ email });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

    await User.create({
      name: "Krikbuzz Admin",
      email,
      password: hashedPassword,
      role: "admin",
    });

    console.log("Initial admin created");
  }
};

// Graceful shutdown
let scheduleTimer = null;
const shutdown = () => {
  if (scheduleTimer) clearInterval(scheduleTimer);
  stopAllSimulators();
  server.close(() => process.exit(0));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// Start application
const startServer = async () => {
  try {
    await connectDB();

    await initializeDemoMatch();
    await initializeAdmin();

    await initializeSocket(server);

    // Periodically reconcile expired scheduled matches (cancel if unplayed, complete if played)
    await reconcileScheduledMatches().catch((err) =>
      console.error("Schedule reconciliation error:", err.message)
    );
    scheduleTimer = setInterval(() => {
      reconcileScheduledMatches().catch((err) =>
        console.error("Schedule reconciliation error:", err.message)
      );
    }, 30000);

    const PORT = process.env.PORT || 5000;

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
