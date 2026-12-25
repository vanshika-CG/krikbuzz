import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  calculateScore,
  buildInningsSummaryStats,
} from "../src/utils/scoreCalculator.js";
import {
  parseInningsSummaryResponse,
  buildFallbackInningsSummary,
} from "../src/services/aiService.js";
import { getBucket, getPoints } from "../src/services/predictionService.js";
import { parseModerationVerdict } from "../src/services/moderationService.js";
import {
  rollBallOutcome,
  getTeamPlayers,
  getBowlersForTeam,
} from "../src/utils/cricketHelpers.js";
import {
  createMatchSchema,
  predictionSchema,
  chatMessageSchema,
  askMatchSchema,
  signupSchema,
} from "../src/middleware/validate.js";

describe("scoreCalculator", () => {
  it("calculates runs, wickets, overs, and run rate accurately including extras", () => {
    const balls = [
      { runs: 4, wicket: false, legal: true },
      { runs: 1, wicket: false, legal: false }, // wide
      { runs: 0, wicket: true, legal: true },
      { runs: 6, wicket: false, legal: true },
      { runs: 1, wicket: false, legal: true },
      { runs: 0, wicket: false, legal: true },
      { runs: 2, wicket: false, legal: true },
    ];
    const score = calculateScore(balls);
    assert.equal(score.runs, 14);
    assert.equal(score.wickets, 1);
    assert.equal(score.legalBalls, 6);
    assert.equal(score.overs, "1.0");
    assert.equal(score.runRate, 14);
  });

  it("handles zero deliveries cleanly", () => {
    const score = calculateScore([]);
    assert.deepEqual(score, {
      runs: 0,
      wickets: 0,
      overs: "0.0",
      legalBalls: 0,
      runRate: 0,
    });
  });
});

describe("predictionService scoring", () => {
  it("maps runs to exact buckets", () => {
    assert.equal(getBucket(0), "0-5");
    assert.equal(getBucket(5), "0-5");
    assert.equal(getBucket(6), "6-10");
    assert.equal(getBucket(10), "6-10");
    assert.equal(getBucket(11), "11+");
    assert.equal(getBucket(24), "11+");
  });

  it("awards 10 for exact, 3 for adjacent, 0 for miss", () => {
    assert.equal(getPoints("6-10", "6-10"), 10);
    assert.equal(getPoints("0-5", "6-10"), 3);
    assert.equal(getPoints("11+", "6-10"), 3);
    assert.equal(getPoints("0-5", "11+"), 0);
    assert.equal(getPoints("11+", "0-5"), 0);
  });
});

describe("moderationService parser", () => {
  it("normalizes punctuation, casing, and whitespace", () => {
    assert.equal(parseModerationVerdict("SAFE"), "SAFE");
    assert.equal(parseModerationVerdict("safe.\n"), "SAFE");
    assert.equal(parseModerationVerdict("**SAFE**"), "SAFE");
    assert.equal(parseModerationVerdict("UNSAFE."), "UNSAFE");
    assert.equal(parseModerationVerdict("  unsafe  "), "UNSAFE");
  });

  it("returns null for unexpected output", () => {
    assert.equal(parseModerationVerdict("MAYBE"), null);
    assert.equal(parseModerationVerdict(""), null);
    assert.equal(parseModerationVerdict(null), null);
  });
});

describe("cricketHelpers ball outcome invariants", () => {
  it("never awards batsman runs or wickets on wides/byes/leg-byes across 2000 balls", () => {
    for (let i = 0; i < 2000; i += 1) {
      const b = rollBallOutcome();
      assert.equal(b.totalRuns, b.batsmanRuns + b.extras);

      if (b.extraType === "wide") {
        assert.equal(b.batsmanRuns, 0);
        assert.equal(b.legal, false);
        assert.equal(b.wicket, false);
        assert.equal(b.dismissalType, null);
      }

      if (b.extraType === "no-ball") {
        assert.equal(b.legal, false);
        assert.equal(b.wicket, false);
      }

      if (b.extraType === "bye" || b.extraType === "leg-bye") {
        assert.equal(b.batsmanRuns, 0);
        assert.equal(b.legal, true);
        assert.equal(b.wicket, false);
      }

      if (b.wicket) {
        assert.ok(b.dismissalType);
      }
    }
  });

  it("returns 11 players and 5 bowlers for known and custom teams", () => {
    assert.equal(getTeamPlayers("India").length, 11);
    assert.equal(getBowlersForTeam("India").length, 5);
    assert.equal(getTeamPlayers("Super Strikers").length, 11);
    assert.equal(getBowlersForTeam("Super Strikers").length, 5);
  });
});

describe("zod validation schemas", () => {
  it("validates match creation and rejects identical teams or invalid IDs", () => {
    const ok = createMatchSchema.safeParse({
      matchId: "ind-aus-t20",
      team1: "India",
      team2: "Australia",
      maxOvers: 5,
    });
    assert.equal(ok.success, true);

    const sameTeam = createMatchSchema.safeParse({
      matchId: "dup-match",
      team1: "India",
      team2: "india",
    });
    assert.equal(sameTeam.success, false);

    const badId = createMatchSchema.safeParse({
      matchId: "bad id with spaces!",
      team1: "India",
      team2: "Australia",
    });
    assert.equal(badId.success, false);
  });

  it("validates predictions, chat messages, ask questions, and signup", () => {
    assert.equal(
      predictionSchema.safeParse({ innings: 1, over: 2, bucket: "6-10" }).success,
      true
    );
    assert.equal(
      predictionSchema.safeParse({ innings: 1, over: 0, bucket: "6-10" }).success,
      false
    );
    assert.equal(
      chatMessageSchema.safeParse({ text: "   " }).success,
      false
    );
    assert.equal(
      askMatchSchema.safeParse({ question: "a".repeat(301) }).success,
      false
    );
    assert.equal(
      signupSchema.safeParse({
        name: "Fan",
        email: "fan@example.com",
        password: "short",
      }).success,
      false
    );
  });
});

describe("buildInningsSummaryStats", () => {
  it("aggregates top scorer, top bowler, extras, boundaries, and over totals accurately", () => {
    const balls = [
      { over: 1, batter: "R. Sharma", bowler: "M. Starc", runs: 4, batsmanRuns: 4, extras: 0, extraType: "none", legal: true, wicket: false },
      { over: 1, batter: "R. Sharma", bowler: "M. Starc", runs: 1, batsmanRuns: 0, extras: 1, extraType: "wide", legal: false, wicket: false },
      { over: 1, batter: "R. Sharma", bowler: "M. Starc", runs: 6, batsmanRuns: 6, extras: 0, extraType: "none", legal: true, wicket: false },
      { over: 1, batter: "R. Sharma", bowler: "M. Starc", runs: 0, batsmanRuns: 0, extras: 0, extraType: "none", legal: true, wicket: true, dismissalType: "caught" },
      { over: 2, batter: "V. Kohli", bowler: "P. Cummins", runs: 2, batsmanRuns: 2, extras: 0, extraType: "none", legal: true, wicket: false },
    ];
    const stats = buildInningsSummaryStats(balls);
    assert.equal(stats.score.runs, 13);
    assert.equal(stats.score.wickets, 1);
    assert.equal(stats.score.legalBalls, 4);
    assert.equal(stats.boundaries.fours, 1);
    assert.equal(stats.boundaries.sixes, 1);
    assert.equal(stats.extras.wides, 1);
    assert.equal(stats.topScorer.name, "R. Sharma");
    assert.equal(stats.topScorer.runs, 10);
    assert.equal(stats.topScorer.balls, 3); // wide does not count as ball faced
    assert.equal(stats.topBowler.name, "M. Starc");
    assert.equal(stats.topBowler.wickets, 1);
    assert.equal(stats.overTotals.length, 2);
    assert.equal(stats.overTotals[0].runs, 11);
    assert.equal(stats.overTotals[1].runs, 2);
  });
});

describe("innings summary AI helpers", () => {
  it("parses strict JSON and strips markdown fences", () => {
    const raw = '```json\n{"summary":"India posted 180/4.","highlights":["H1","H2","H3"]}\n```';
    const parsed = parseInningsSummaryResponse(raw);
    assert.deepEqual(parsed, {
      summary: "India posted 180/4.",
      highlights: ["H1", "H2", "H3"],
    });
    assert.equal(parseInningsSummaryResponse("not json"), null);
    assert.equal(
      parseInningsSummaryResponse('{"summary":"Only 2","highlights":["H1","H2"]}'),
      null
    );
  });

  it("builds a grounded fallback summary with 3 highlights", () => {
    const stats = buildInningsSummaryStats([
      { over: 1, batter: "V. Kohli", bowler: "M. Starc", runs: 4, batsmanRuns: 4, extras: 0, extraType: "none", legal: true, wicket: false },
    ]);
    const fallback = buildFallbackInningsSummary("India", 1, stats);
    assert.ok(fallback.summary.includes("India"));
    assert.equal(fallback.highlights.length, 3);
    assert.ok(fallback.highlights[0].includes("V. Kohli"));
  });
});
