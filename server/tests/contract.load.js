import "dotenv/config";
import assert from "node:assert/strict";
import WebSocket from "ws";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:5000";
const WS_BASE = BASE_URL.replace(/^http/, "ws");
const MATCH_ID = process.env.TEST_MATCH_ID || "demo";
const CLIENT_COUNT = Number(process.env.TEST_WS_CLIENTS || 50);

const api = async (path, { method = "GET", token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
};

const connectWsClient = (matchId, since) =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(
      `${WS_BASE}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`
    );
    const replayed = [];
    const liveBalls = [];
    let replayDone = false;

    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("WebSocket replay timeout"));
    }, 10000);

    ws.on("message", (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === "ball") {
        if (!replayDone) {
          replayed.push({ seq: msg.seq, receivedAt: Date.now() });
        } else {
          liveBalls.push({ seq: msg.seq, receivedAt: Date.now() });
        }
      } else if (msg.type === "replay-complete") {
        replayDone = true;
        clearTimeout(timer);
        resolve({ ws, replayed, liveBalls, lastSeq: msg.lastSeq });
      }
    });

    ws.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

const run = async () => {
  console.log(`\nRunning Krikbuzz Live contract & load tests against ${BASE_URL}\n`);

  // 1. Health check
  const health = await api("/api/health");
  assert.equal(health.status, 200, "GET /api/health must return 200");
  assert.deepEqual(health.data, { status: "ok" });
  console.log("✔ GET /api/health -> { status: 'ok' }");

  // 2. Signup & Login
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const fanCreds = {
    name: `Contract Fan ${unique}`,
    email: `fan_${unique}@krikbuzz.test`,
    password: "Password123!",
  };

  const signup = await api("/api/auth/signup", {
    method: "POST",
    body: fanCreds,
  });
  assert.equal(signup.status, 201, "POST /api/auth/signup must return 201");
  assert.ok(signup.data?.token, "Signup must return token");
  assert.equal(signup.data?.user?.role, "fan", "Public signup role must be fan");

  const login = await api("/api/auth/login", {
    method: "POST",
    body: { email: fanCreds.email, password: fanCreds.password },
  });
  assert.equal(login.status, 200, "POST /api/auth/login must return 200");
  assert.ok(login.data?.token, "Login must return token");
  const fanToken = login.data.token;
  console.log("✔ POST /api/auth/signup & /api/auth/login -> fan token & role");

  // 3. Admin-only simulate enforcement
  const unauthSim = await api(`/api/matches/${MATCH_ID}/simulate`, {
    method: "POST",
  });
  assert.equal(unauthSim.status, 401, "Unauthenticated simulate must return 401");

  const fanSim = await api(`/api/matches/${MATCH_ID}/simulate`, {
    method: "POST",
    token: fanToken,
  });
  assert.equal(fanSim.status, 403, "Fan simulate must return 403");
  console.log("✔ POST /api/matches/:id/simulate enforces admin role (401/403)");

  // Optional admin login if env vars are provided
  let adminToken = null;
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const adminLogin = await api("/api/auth/login", {
      method: "POST",
      body: {
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      },
    });
    if (adminLogin.status === 200 && adminLogin.data?.user?.role === "admin") {
      adminToken = adminLogin.data.token;
      console.log("✔ Admin login verified");
    }
  }

  // 4. Matches & Balls replay endpoint
  const matchesRes = await api("/api/matches");
  assert.equal(matchesRes.status, 200);
  assert.ok(Array.isArray(matchesRes.data), "GET /api/matches must return array");
  const demoMatch = matchesRes.data.find((m) => m.matchId === MATCH_ID);
  assert.ok(demoMatch, `Match '${MATCH_ID}' must exist`);

  const ballsRes = await api(`/api/matches/${MATCH_ID}/balls?since=0`);
  assert.equal(ballsRes.status, 200);
  assert.ok(Array.isArray(ballsRes.data?.balls), "GET /balls must return { balls }");
  const existingBalls = ballsRes.data.balls;
  for (let i = 1; i < existingBalls.length; i += 1) {
    assert.ok(
      existingBalls[i].seq > existingBalls[i - 1].seq,
      "Balls must be strictly ordered by seq"
    );
  }
  const latestSeq = existingBalls.length
    ? existingBalls[existingBalls.length - 1].seq
    : 0;
  console.log(
    `✔ GET /api/matches & /balls?since=0 (${existingBalls.length} balls, latest seq=${latestSeq})`
  );

  // 5. Predictions & double-prediction guard
  const currentOver = Math.max(1, demoMatch.currentOver || 1);
  const started = Array.isArray(demoMatch.startedOvers)
    ? demoMatch.startedOvers.includes(`${demoMatch.innings}:${currentOver}`)
    : false;
  const targetOver = started ? currentOver + 1 : currentOver;

  if (targetOver <= (demoMatch.maxOvers || 20)) {
    const pred1 = await api(`/api/matches/${MATCH_ID}/predictions`, {
      method: "POST",
      token: fanToken,
      body: { innings: demoMatch.innings || 1, over: targetOver, bucket: "6-10" },
    });
    assert.equal(pred1.status, 201, "Valid prediction must return 201");

    const predDup = await api(`/api/matches/${MATCH_ID}/predictions`, {
      method: "POST",
      token: fanToken,
      body: { innings: demoMatch.innings || 1, over: targetOver, bucket: "0-5" },
    });
    assert.equal(predDup.status, 409, "Duplicate prediction must return 409");
    console.log("✔ POST /api/matches/:id/predictions locking & 409 duplicate guard");
  }

  // 6. Leaderboard
  const lb = await api(`/api/matches/${MATCH_ID}/leaderboard`);
  assert.equal(lb.status, 200);
  assert.ok(Array.isArray(lb.data?.leaderboard));
  console.log("✔ GET /api/matches/:id/leaderboard");

  // 7. Chat rate limit (5 / 10s) & AI moderation
  let rateLimited = false;
  for (let i = 1; i <= 6; i += 1) {
    const chatRes = await api(`/api/matches/${MATCH_ID}/chat`, {
      method: "POST",
      token: fanToken,
      body: { text: `Go India! Cheer #${i}` },
    });
    if (chatRes.status === 429) {
      rateLimited = true;
      break;
    }
    assert.ok(
      chatRes.status === 201 || chatRes.status === 503,
      `Unexpected chat status ${chatRes.status}`
    );
  }
  assert.ok(rateLimited, "6th chat message within 10s must return 429");
  console.log("✔ POST /api/matches/:id/chat enforces 5 msgs / 10s rate limit (429)");

  // 8. Ask the match
  const askRes = await api(`/api/matches/${MATCH_ID}/ask`, {
    method: "POST",
    token: fanToken,
    body: { question: "What is the current score?" },
  });
  if (askRes.status === 200) {
    assert.equal(typeof askRes.data?.answer, "string");
    console.log("✔ POST /api/matches/:id/ask returned grounded answer");
  } else {
    console.log(`ℹ POST /api/matches/:id/ask returned ${askRes.status} (check GEMINI_API_KEY)`);
  }

  // 9. 50-client WebSocket replay + <1s fan-out test
  const replaySince = Math.max(0, latestSeq - 2);
  const clients = await Promise.all(
    Array.from({ length: CLIENT_COUNT }, () => connectWsClient(MATCH_ID, replaySince))
  );

  for (const client of clients) {
    for (let i = 1; i < client.replayed.length; i += 1) {
      assert.ok(
        client.replayed[i].seq > client.replayed[i - 1].seq,
        "Replayed balls must be strictly increasing"
      );
    }
  }
  console.log(
    `✔ ${CLIENT_COUNT} WS clients connected at /ws?matchId=${MATCH_ID}&since=${replaySince} & replayed in order`
  );

  let triggerTime = Date.now();
  if (adminToken) {
    const simRes = await api(`/api/matches/${MATCH_ID}/simulate`, {
      method: "POST",
      token: adminToken,
    });
    if (simRes.status === 201) {
      triggerTime = Date.now();
    }
  }

  // Wait up to 4.5s for at least one live ball to arrive on all 50 clients
  const deadline = Date.now() + 4500;
  while (Date.now() < deadline) {
    if (clients.every((c) => c.liveBalls.length > 0)) break;
    await new Promise((r) => setTimeout(r, 50));
  }

  const receivedAll = clients.every((c) => c.liveBalls.length > 0);
  assert.ok(receivedAll, "All 50 WS clients must receive a live ball within 4.5s");

  const firstSeq = clients[0].liveBalls[0].seq;
  const arrivalTimes = clients.map((c) => {
    const matchBall = c.liveBalls.find((b) => b.seq === firstSeq);
    assert.ok(matchBall, `Client missed live ball seq ${firstSeq}`);
    return matchBall.receivedAt;
  });

  const spreadMs = Math.max(...arrivalTimes) - Math.min(...arrivalTimes);
  const maxLatencyMs = Math.max(...arrivalTimes) - triggerTime;

  assert.ok(
    spreadMs <= 1000,
    `WS fan-out spread across ${CLIENT_COUNT} clients was ${spreadMs}ms (> 1000ms)`
  );
  console.log(
    `✔ ${CLIENT_COUNT}/50 WS clients received seq ${firstSeq} (fan-out spread: ${spreadMs}ms, max from trigger: ${maxLatencyMs}ms)`
  );

  for (const c of clients) {
    c.ws.close();
  }

  console.log("\nAll contract & 50-client realtime checks passed!\n");
};

run().catch((err) => {
  console.error("\nContract test failed:", err.message);
  process.exit(1);
});
