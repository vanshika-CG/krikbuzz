# Krikbuzz Live

A real-time, mobile-first cricket match centre with AI commentary, grounded match Q&A, AI innings summaries, predictions, leaderboards, and moderated fan chat.

## Architecture

- **Web Client (`client/`):** React 19 + Vite + Tailwind CSS v4 + Socket.IO client, PWA manifest + service worker for offline scorecard fallback, browser notifications for wickets, and Web Speech API voice input for *Ask the match*.
- **API & Realtime Server (`server/`):** Node.js + Express 5 + MongoDB (Mongoose transactions) + Redis (pub/sub & distributed locking) + Google Gemini (`@google/genai`).
- **Dual Realtime Transports:**
  - **Native WebSocket** at `/ws?matchId=<id>&since=<seq>` (`ws`) — emits JSON `{ "type": "ball", "seq": <int>, ... }` with full replay and Redis pub/sub cross-instance fan-out.
  - **Socket.IO** at `/socket.io/?matchId=<id>&since=<seq>` with `@socket.io/redis-adapter`.
- **Always-Live Demo Simulator:** Auto-starts on server boot for match id `demo` (default `2500ms` per ball, configurable via `DEMO_SIMULATOR_INTERVAL_MS`, capped at `<= 3000ms`), loops indefinitely while keeping `seq` strictly monotonic.

## Quick Start

### 1. Environment Variables

Copy `server/.env.example` → `server/.env` and configure:

- `MONGO_URI` — MongoDB replica-set connection string (Atlas or local)
- `REDIS_URL` — Redis connection string (e.g. `redis://localhost:6379`)
- `JWT_SECRET` — Strong random secret for signing Bearer tokens
- `GEMINI_API_KEY` — Google Gemini API key (optional `GEMINI_MODEL`, default `gemini-3.5-flash-lite`)
- `CLIENT_URL` — Frontend origin (default `http://localhost:5173`)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — Initial admin seed credentials
- `DEMO_SIMULATOR_INTERVAL_MS` — Optional demo ball interval (`1000`–`3000`, default `2500`)

Copy `client/.env.example` → `client/.env` and set `VITE_API_URL` (default `http://localhost:5000/api`).

### 2. Run Locally

```bash
# Server
cd server
npm install
npm run dev

# Client (in a second terminal)
cd client
npm install
npm run dev
```

### 3. Run 2 Instances (Redis Pub/Sub)

Start a second server instance on another port pointing at the same `MONGO_URI` and `REDIS_URL`:

```bash
PORT=5001 npm start
```

Both Socket.IO (`@socket.io/redis-adapter`) and native `/ws` (`krikbuzz:ws` Redis pub/sub channel) fan out events across instances, and a Redis distributed lock (`simulation:lock:<matchId>`) ensures only one instance bowls each delivery.

## API & WebSocket Contract

| Method / Path | Auth | Description |
|---|---|---|
| `GET /api/health` | Public | `{ "status": "ok" }` |
| `POST /api/auth/signup` | Public | `{ name, email, password }` → `{ token, user }` (role forced to `fan`) |
| `POST /api/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| `GET /api/matches` | Public | List matches with computed scorecards & chase info |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` after `seq` in ascending order |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Native WebSocket; replays missed balls then streams live `{ type: "ball", seq, ... }` |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` where `bucket` is `0-5`, `6-10`, or `11+` |
| `GET /api/matches/:id/leaderboard` | Public | Live match prediction leaderboard (10 exact, 3 adjacent, 0 miss) |
| `POST /api/matches/:id/chat` | Bearer | Rate-limited (5 msgs / 10s), AI-moderated (HTTP `422` on abuse) |
| `POST /api/matches/:id/ask` | Bearer | `{ question }` → `{ answer }` grounded in full stored match stats |
| `POST /api/matches/:id/simulate` | Admin | Manually bowl one delivery |
| `POST /api/matches/:id/simulator/start` | Admin | Start server-side auto-simulator |
| `POST /api/matches/:id/simulator/stop` | Admin | Stop server-side auto-simulator |

## Walkthrough Notes

### How a reconnecting fan gets missed balls without missing or duplicating any
1. The client sends its last received sequence number via `since=<lastSeq>` on `/ws` or Socket.IO.
2. Immediately on connect, the server sets `replaying = true` and initializes a per-socket `pending` buffer.
3. While MongoDB runs `Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 })`, any live ball that arrives is pushed into `pending` instead of emitted out of order.
4. Once the DB replay finishes, `pending` is sorted by `seq`, deduplicated against `lastDelivered`, and drained before setting `replaying = false`.
5. Finally, the server emits `{ type: "replay-complete", lastSeq }` and resumes direct live streaming. When `demo` loops, `nextSeq` stays monotonically increasing so connected clients never drop new balls.

### How we stop the AI from inventing stats
- **Per-ball commentary:** Prompts Gemini strictly with that single delivery's verified fields (`batter`, `bowler`, `runs`, `extraType`, `wicket`, `dismissalType`). Runs asynchronously so it never blocks the live feed.
- **Ask the match:** Aggregates complete batting, bowling, boundary, extras, and over totals from **all** stored `Ball` records in MongoDB (`buildInningsSummaryStats`), plus the last 12 deliveries and saved innings summaries. If the data cannot answer a question, the prompt forces the exact sentinel `INSUFFICIENT_DATA`, which the controller maps to a clear refusal.
- **Innings summaries:** Requests strict JSON with exactly 3 highlights grounded in computed stats, with a deterministic stats-only fallback if Gemini is unavailable or returns invalid JSON.

### What breaks first at 100,000 concurrent fans
1. **WebSocket fan-out CPU & file descriptors on a single Node process:** 100k TLS sockets exceed one instance's memory/event-loop budget. *Fix:* Horizontal scaling behind an L4/L7 load balancer with Redis pub/sub (or dedicated edge fan-out nodes / managed WS gateway) and pre-serialized JSON payloads so `JSON.stringify` runs once per ball, not 100,000 times.
2. **Reconnect thundering herd on MongoDB:** If a network blip drops 20k fans simultaneously, 20k concurrent `Ball.find({ seq: { $gt: since } })` queries will saturate MongoDB. *Fix:* Serve recent balls (e.g., last 240 deliveries) from an in-memory/Redis ring buffer (`ZRANGEBYSCORE` / sorted list) and fall back to MongoDB only for older sequences.
3. **LLM latency/quotas on chat moderation & commentary:** High chat volume will hit Gemini rate limits. *Fix:* Add a fast local profanity/regex pre-filter and message queue with backpressure before calling the LLM.
4. **Full-collection reads in `GET /api/matches` and `POST /api/matches/:id/ask`:** Cache computed innings scorecards in Redis and update incrementally on each ball instead of scanning all balls per request.

## Testing & Verification

```bash
# Server unit tests (13 tests across 7 suites)
cd server && npm test

# Live HTTP + 50-client WebSocket contract test (with server running)
cd server && npm run test:contract

# Client lint & production build
cd client && npm run lint && npm run build
```
