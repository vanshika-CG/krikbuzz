import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
    {
        matchId: {
            type: String,
            required: true,
            unique: true
        },

        team1: {
            type: String,
            default: "India"
        },

        team2: {
            type: String,
            default: "Australia"
        },

        status: {
            type: String,
            enum: ["live", "completed"],
            default: "live"
        },

        innings: {
            type: Number,
            default: 1
        },

        startedOvers: {
            type: [String],
            default: []
        },

        predictionLockVersion: {
            type: Number,
            default: 0
        },

        totalRuns: {
            type: Number,
            default: 0
        },

        wickets: {
            type: Number,
            default: 0
        },

        currentOver: {
            type: Number,
            default: 1
        },

        legalBallsInOver: {
            type: Number,
            default: 0
        },

        nextSeq: {
            type: Number,
            default: 1
        }
    },
    {
        timestamps: true
    }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;