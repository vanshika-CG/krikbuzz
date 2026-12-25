import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
    },

    team1: {
      type: String,
      default: "India",
    },

    team2: {
      type: String,
      default: "Australia",
    },

    status: {
      type: String,
      enum: ["scheduled", "live", "completed", "cancelled"],
      default: "live",
    },

    scheduledAt: {
      type: Date,
      default: null,
    },

    venue: {
      type: String,
      default: null,
    },

    innings: {
      type: Number,
      default: 1,
    },

    maxOvers: {
      type: Number,
      default: 20,
      min: 1,
      max: 50,
    },

    firstInningsRuns: {
      type: Number,
      default: null,
    },

    target: {
      type: Number,
      default: null,
    },

    result: {
      type: String,
      default: null,
    },

    striker: {
      type: String,
      default: null,
    },

    nonStriker: {
      type: String,
      default: null,
    },

    bowler: {
      type: String,
      default: null,
    },

    nextBatterIndex: {
      type: Number,
      default: 2,
    },

    startedOvers: {
      type: [String],
      default: [],
    },

    predictionLockVersion: {
      type: Number,
      default: 0,
    },

    totalRuns: {
      type: Number,
      default: 0,
    },

    wickets: {
      type: Number,
      default: 0,
    },

    currentOver: {
      type: Number,
      default: 1,
    },

    legalBallsInOver: {
      type: Number,
      default: 0,
    },

    nextSeq: {
      type: Number,
      default: 1,
    },

    inningsSummaries: {
      type: [
        {
          innings: { type: Number, required: true },
          team: { type: String, required: true },
          scoreText: { type: String, required: true },
          summary: { type: String, required: true },
          highlights: { type: [String], default: [] },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;
