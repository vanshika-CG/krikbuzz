import express from "express";
import http from "http";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

import connectDB from "./config/db.js";

import User from "./models/User.js";
import Match from "./models/Match.js";

import chatRoutes from "./routes/chatRoutes.js";

import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";

import predictionRoutes from "./routes/predictionRoutes.js";

import { initializeSocket } from "./sockets/socketHandler.js";
import { startSimulator } from "./simulator/ballSimulator.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

// Middleware
app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000"
}));

app.use(express.json({ limit: "10kb" }));

// Health API
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok"
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);

// Create demo match if it doesn't exist.
const initializeDemoMatch = async () => {
  await Match.updateOne(
    { matchId: "demo" },
    {
      $setOnInsert: {
        matchId: "demo",
        team1: "India",
        team2: "Australia",
        status: "live",
        innings: 1,
        nextSeq: 1
      }
    },
    { upsert: true }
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
    const hashedPassword = await bcrypt.hash(
      ADMIN_PASSWORD,
      12
    );

    await User.create({
      name: "Krikbuzz Admin",
      email,
      password: hashedPassword,
      role: "admin"
    });

    console.log("Initial admin created");
  }
};

// Start application
const startServer = async () => {
  try {
    await connectDB();

    await initializeDemoMatch();
    await initializeAdmin();

    await initializeSocket(server);

    const PORT = process.env.PORT || 5000;

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);

      // Start the always-live demo match.
      //   startSimulator("demo");
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();