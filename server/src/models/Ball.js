import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
    },

    seq: {
      type: Number,
      required: true,
    },

    innings: {
      type: Number,
      required: true,
    },

    over: {
      type: Number,
      required: true,
    },

    ball: {
      type: Number,
      required: true,
    },

    runs: {
      type: Number,
      default: 0,
    },

    batsmanRuns: {
      type: Number,
      default: 0,
    },

    extras: {
      type: Number,
      default: 0,
    },

    extraType: {
      type: String,
      enum: ["none", "wide", "no-ball", "bye", "leg-bye"],
      default: "none",
    },

    wicket: {
      type: Boolean,
      default: false,
    },

    dismissalType: {
      type: String,
      enum: [null, "bowled", "caught", "lbw", "run out", "stumped"],
      default: null,
    },

    batter: {
      type: String,
      default: null,
    },

    bowler: {
      type: String,
      default: null,
    },

    legal: {
      type: Boolean,
      default: true,
    },

    commentary: {
      type: String,
      default: "Ball delivered.",
    },
  },
  {
    timestamps: true,
  }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

ballSchema.index({ matchId: 1, innings: 1, seq: 1 });

const Ball = mongoose.model("Ball", ballSchema);

export default Ball;
