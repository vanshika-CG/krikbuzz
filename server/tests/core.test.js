import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { calculateScore } from "../src/utils/scoreCalculator.js";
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
