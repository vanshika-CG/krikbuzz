# Krikbuzz Live — System Architecture

> Technical architecture and implementation documentation for Krikbuzz Live.

---

# 1. Project Overview

Krikbuzz Live is a real-time, mobile-first cricket match centre that provides fans with live match information, interactive predictions, AI-generated commentary, match-related AI questions, and moderated fan chat.

The primary objective is to deliver live cricket updates reliably, even when users experience network interruptions or when the application runs across multiple backend instances.

## 1.1 Core Features

| Feature | Description |
|---|---|
| Live Scoreboard | Displays runs, wickets, overs and match information. |
| Ball-by-Ball Feed | Delivers every cricket delivery in real time. |
| Ball Simulator | Continuously generates deliveries for the demo match. |
| AI Commentary | Generates contextual commentary for each delivery. |
| Ask the Match | Answers questions using stored match statistics. |
| AI Innings Summary | Generates three important highlights at innings end. |
| Predictions | Allows fans to predict runs scored in the next over. |
| Leaderboard | Ranks fans according to prediction points. |
| Fan Chat | Allows fans to communicate during a match. |
| Chat Moderation | Uses AI to identify inappropriate messages. |
| PWA | Supports application installation and offline scorecard fallback. |
| Voice Input | Allows users to ask match questions using speech input. |
| Push Notifications | Supports browser notifications for wicket events. |

---

# 2. Technology Stack

The application follows a client-server architecture with separate responsibilities for presentation, business logic, persistence, real-time communication and AI processing.

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 19 | User interface |
| Build Tool | Vite | Frontend development and production builds |
| Styling | Tailwind CSS v4 | Responsive UI |
| API Server | Node.js | Backend runtime |
| Backend Framework | Express 5 | HTTP APIs and middleware |
| Database | MongoDB | Persistent application data |
| ODM | Mongoose | Database schemas and queries |
| Real-Time | Native WebSocket (`ws`) | Ball event streaming |
| Real-Time | Socket.IO | Event-based client communication |
| Distributed Messaging | Redis Pub/Sub | Cross-instance event delivery |
| Distributed Locking | Redis | Prevents multiple simulator instances from generating the same delivery |
| Authentication | JWT | Bearer token authentication |
| Password Security | bcrypt | Password hashing |
| AI | Google Gemini | Commentary, Q&A and moderation |
| AI SDK | `@google/genai` | Gemini API integration |
| PWA | Web App Manifest + Service Worker | Installability and offline fallback |
| Voice | Web Speech API | Speech input for Ask the Match |

---

# 3. High-Level System Architecture

Krikbuzz Live separates frontend functionality from backend processing.

The frontend communicates with the backend through two primary channels:

1. REST APIs for authentication, match information, predictions, chat and AI questions.
2. Real-time connections for receiving live cricket events.

The backend interacts with MongoDB for persistent storage, Redis for distributed coordination and Gemini for AI-related functionality.

## 3.1 Architecture Diagram

```mermaid
flowchart TB
    U[Cricket Fans]

    subgraph CLIENT["React 19 - Vite Frontend"]
        UI[Mobile-first UI]
        SCORE[Live Scoreboard]
        PRED[Predictions]
        CHAT[Fan Chat]
        ASK[Ask the Match]
        PWA[PWA / Service Worker]
    end

    subgraph SERVER["Node.js + Express Backend"]
        API[REST API Routes]
        AUTH[Authentication Middleware]
        CTRL[Controllers]
        SERVICES[Business Services]
        SIM[Ball Simulator]
        WS[Native WebSocket Server]
        SIO[Socket.IO Server]
    end

    subgraph DATA["Data and Messaging"]
        MONGO[(MongoDB)]
        REDIS[(Redis)]
    end

    GEMINI[Google Gemini API]

    U --> UI
    UI --> SCORE
    UI --> PRED
    UI --> CHAT
    UI --> ASK
    UI --> PWA

    UI -->|HTTP Requests| API
    UI -->|Native WebSocket| WS
    UI -->|Socket.IO| SIO

    API --> AUTH
    AUTH --> CTRL
    CTRL --> SERVICES

    SERVICES --> MONGO
    SERVICES --> GEMINI

    SIM --> MONGO
    SIM --> REDIS

    WS <--> REDIS
    SIO <--> REDIS

    SERVICES --> REDIS
```

## 3.2 Component Responsibilities

### Frontend

The React application is responsible for:

- Displaying match information.
- Connecting to real-time transports.
- Updating the scoreboard when new balls arrive.
- Showing ball-by-ball commentary.
- Submitting predictions.
- Displaying leaderboards.
- Sending and receiving chat messages.
- Providing AI question-and-answer functionality.
- Managing PWA installation and offline fallback.

### Backend

The Node.js backend handles:

- HTTP requests and API responses.
- Authentication and role authorization.
- Match and ball processing.
- Prediction validation and scoring.
- Chat rate limiting and moderation.
- AI integration.
- Real-time event distribution.
- Simulator coordination.

### MongoDB

MongoDB is the persistent storage layer.

It stores application entities such as users, matches, balls, predictions, chat messages and commentary.

### Redis

Redis provides distributed communication and coordination.

It is used for:

- Socket.IO cross-instance event distribution.
- Native WebSocket cross-instance event distribution.
- Distributed simulator locking.

### Gemini

Gemini provides AI capabilities for:

- Ball commentary.
- Match-related questions.
- Chat moderation.
- Innings summaries.

---

# 4. Frontend Architecture

The frontend is built with React 19, Vite and Tailwind CSS v4.

It is designed as a mobile-first application so that cricket fans can access match information from mobile devices.

## 4.1 Main Frontend Modules

| Module | Responsibility |
|---|---|
| Match Centre | Displays match information and scorecards |
| Live Scoreboard | Updates the score from incoming ball events |
| Ball Feed | Displays deliveries in sequence |
| Prediction Interface | Allows fans to predict the next over |
| Leaderboard | Displays prediction rankings |
| Chat Interface | Displays and submits fan messages |
| Ask the Match | Sends natural-language questions |
| PWA Layer | Provides installability and offline fallback |
| Voice Input | Converts speech into a question |

## 4.2 Frontend Data Flow

```mermaid
flowchart TD
    A[React Application] --> B[API Client]
    A --> C[Realtime Client]
    A --> D[Service Worker]

    B --> E[Express REST APIs]
    C --> F[WebSocket / Socket.IO]

    E --> G[API Response]
    F --> H[Ball Events]

    G --> I[React State]
    H --> I

    I --> J[Scoreboard]
    I --> K[Ball Feed]
    I --> L[Predictions]
    I --> M[Leaderboard]
```

REST APIs provide initial match information, while real-time connections deliver new events.

The frontend combines both sources to display the current match state.

---

# 5. Backend Architecture

The backend uses Node.js and Express 5.

The application separates HTTP routing, authentication, controllers, services, database models, real-time communication and simulator logic.

## 5.1 Backend Request Lifecycle

```mermaid
sequenceDiagram
    participant C as React Client
    participant R as Express Router
    participant M as Middleware
    participant CT as Controller
    participant S as Service
    participant DB as MongoDB

    C->>R: HTTP Request
    R->>M: Route Middleware
    M->>M: Validate Authentication
    M->>CT: Continue Request
    CT->>S: Execute Business Logic
    S->>DB: Read / Write Data
    DB-->>S: Database Result
    S-->>CT: Processed Result
    CT-->>C: HTTP Response
```

## 5.2 Responsibilities

**Routes**

Define API endpoints and connect requests to the appropriate controllers.

**Middleware**

Handles concerns such as authentication, authorization, validation and rate limiting.

**Controllers**

Receive requests, coordinate business operations and return HTTP responses.

**Services**

Contain reusable business logic, including AI operations, prediction scoring and commentary generation.

**Models**

Define MongoDB schemas and database interactions through Mongoose.

**Socket Handlers**

Manage real-time connections, subscriptions, event broadcasting and replay.

**Simulator**

Generates demo cricket deliveries and maintains monotonically increasing sequence numbers.

---

# 6. Authentication and Authorization

The application uses JWT-based authentication with Bearer tokens.

## 6.1 Signup Flow

```mermaid
sequenceDiagram
    participant U as User
    participant API as Auth API
    participant DB as MongoDB

    U->>API: POST /api/auth/signup
    API->>API: Validate User Details
    API->>API: Hash Password with bcrypt
    API->>DB: Create User with fan Role
    DB-->>API: Saved User
    API->>API: Generate JWT
    API-->>U: Token + User Details
```

New public signups are assigned the `fan` role by the server.

Users cannot choose their own administrator role through the signup request.

## 6.2 Login Flow

1. User submits email and password.
2. Backend retrieves the matching user.
3. bcrypt compares the submitted password with the stored password hash.
4. Backend generates a JWT after successful verification.
5. The token is returned to the client.

## 6.3 Protected Requests

Authenticated endpoints receive:

```http
Authorization: Bearer <JWT_TOKEN>
```

Authentication middleware verifies the token before allowing access to protected functionality.

Admin-only operations additionally require role authorization.

## 6.4 Role Responsibilities

| Role | Permissions |
|---|---|
| Fan | View matches, submit predictions, chat and ask questions |
| Admin | Administrative simulator operations and privileged actions |

---

# 7. Live Match and Ball Simulation

Krikbuzz Live includes an always-live demo simulator.

The simulator automatically starts on server boot for match ID `demo`.

## 7.1 Simulator Configuration

| Setting | Value |
|---|---|
| Default match ID | `demo` |
| Default delivery interval | 2500 ms |
| Configurable interval | `DEMO_SIMULATOR_INTERVAL_MS` |
| Maximum configured interval | 3000 ms |
| Simulation behavior | Continuous loop |
| Sequence numbers | Strictly increasing |

The simulator can also be controlled using administrator endpoints.

## 7.2 Ball Generation Flow

```mermaid
flowchart TD
    A[Simulator Starts] --> B[Acquire Redis Lock]
    B --> C{Lock Acquired?}
    C -->|No| D[Wait / Retry]
    D --> B
    C -->|Yes| E[Generate Delivery]
    E --> F[Assign Next Sequence Number]
    F --> G[Persist Ball and Update Match]
    G --> H[Publish Ball Event]
    H --> I[Redis Pub/Sub]
    I --> J[Connected Clients Receive Event]
    J --> K[Wait Configured Interval]
    K --> E
```

The Redis distributed lock ensures that only one server instance controls the simulator for a particular match at a time.

This avoids multiple instances independently generating deliveries for the same demo match.

## 7.3 Sequence Numbers

Every generated ball receives a monotonically increasing sequence number.

Example:

```text
Ball 1  -> seq: 1
Ball 2  -> seq: 2
Ball 3  -> seq: 3
Ball 4  -> seq: 4
```

Sequence numbers provide a reliable ordering mechanism for:

- Live event delivery.
- Reconnection recovery.
- Duplicate detection.
- Client-side state synchronization.

The demo simulator maintains its sequence progression even when the demo match loops.

## 7.4 Cricket Score Calculation

The scoreboard is derived from delivery information.

Important concepts:

- Total runs include batting runs and applicable extras.
- Wickets are counted from valid dismissal events.
- Overs are calculated using legal deliveries.
- Wides and no-balls do not count as legal balls.
- Run rate is based on total runs and legal overs.

For example:

If a team scores 120 runs in 14 overs:

\[
RR = \frac{120}{14} \approx 8.57
\]

A legal delivery counter is important because the notation `14.2 overs` means 14 overs and 2 legal balls, not 14.2 decimal overs.

---

# 8. Dual Real-Time Architecture

Krikbuzz Live supports two real-time transports:

1. Native WebSocket using the `ws` library.
2. Socket.IO using the Socket.IO Redis Adapter.

These transports provide real-time communication with connected clients.

## 8.1 Why Two Transports?

Native WebSocket provides a lightweight protocol for sending JSON events directly.

Socket.IO provides an event-oriented communication layer with features such as rooms and event-based messaging.

The application supports both interfaces, allowing different clients or integration tests to use the relevant transport.

Both transports share the same match event infrastructure.

## 8.2 Native WebSocket

Endpoint:

```text
/ws?matchId=<id>&since=<seq>
```

Example event:

```json
{
  "type": "ball",
  "seq": 26,
  "matchId": "demo",
  "runs": 4
}
```

The example shows the important event structure; the actual ball payload contains the fields generated by the application.

The native WebSocket implementation uses Redis Pub/Sub through the `krikbuzz:ws` channel to distribute events across server instances.

## 8.3 Socket.IO

Connection endpoint:

```text
/socket.io/?matchId=<id>&since=<seq>
```

The Socket.IO Redis Adapter distributes events between Socket.IO servers.

A client connected to one server can receive events generated by another server through Redis-based cross-instance communication.

## 8.4 Real-Time Event Flow

```mermaid
sequenceDiagram
    participant SIM as Ball Simulator
    participant DB as MongoDB
    participant R as Redis
    participant S1 as Server Instance 1
    participant S2 as Server Instance 2
    participant F1 as Fan A
    participant F2 as Fan B

    SIM->>DB: Save New Ball
    SIM->>R: Publish Ball Event

    R->>S1: Deliver Event
    R->>S2: Deliver Event

    S1->>F1: Broadcast Ball
    S2->>F2: Broadcast Ball
```

This allows clients connected to different backend instances to receive the same match updates.

---

# 9. Reconnection and Missed Event Recovery

One of the most important reliability requirements is ensuring that fans do not permanently miss deliveries after temporary network disconnections.

Krikbuzz Live uses sequence-based replay with a pending-event buffer.

## 9.1 The Problem

Imagine a fan is watching a live match and loses their internet connection.

During the disconnection, three deliveries are generated.

Without recovery logic, the fan may miss these updates and display an incorrect scoreboard.

## 9.2 Solution

The frontend remembers the sequence number of the last successfully received ball.

When the client reconnects, it sends the last sequence number using the `since` parameter.

The server then retrieves missed balls from MongoDB.

However, new live balls may arrive while the database replay is still running.

To handle this race condition, the server uses a per-connection pending buffer.

## 9.3 Detailed Reconnection Flow

```mermaid
flowchart TD
    A[Client Disconnects] --> B[Remember Last Received Sequence]
    B --> C[Client Reconnects]
    C --> D[Send since Parameter]
    D --> E[Initialize replaying = true]
    E --> F[Create Pending Event Buffer]
    F --> G[Fetch Missed Balls from MongoDB]
    G --> H[New Live Events Arrive]
    H --> I[Store Live Events in Pending Buffer]
    G --> J[Replay Historical Balls]
    J --> K[Sort Pending Events by Sequence]
    K --> L[Remove Duplicates]
    L --> M[Drain Pending Buffer]
    M --> N[Send replay-complete Event]
    N --> O[Resume Direct Live Streaming]
```

## 9.4 Step-by-Step Implementation

1. The client reconnects with `since=<lastSeq>`.
2. The server initializes `replaying = true`.
3. A per-socket `pending` buffer is created.
4. MongoDB fetches balls where `seq > since`.
5. Historical balls are sorted in ascending sequence order.
6. New live events arriving during replay are buffered.
7. Historical events are delivered.
8. Buffered events are sorted and deduplicated.
9. The pending buffer is drained in order.
10. The server emits a `replay-complete` event.
11. Normal live streaming resumes.

## 9.5 Example

```text
Last received sequence: 25

Fan disconnects.

Server generates:
26, 27, 28

Fan reconnects:
since = 25

MongoDB replay:
26, 27, 28

A new ball arrives during replay:
29

Pending buffer:
29

Final delivery:
26 -> 27 -> 28 -> 29

Replay complete.
```

This design prevents events generated during database replay from being delivered out of order.

The client should also track the last processed sequence and ignore duplicate events.

---

# 10. Redis Architecture

Redis is used for distributed communication and coordination.

It serves three important purposes in Krikbuzz Live.

## 10.1 Redis Pub/Sub for Socket.IO

The Socket.IO Redis Adapter allows multiple Socket.IO servers to communicate.

Without it, each server would only know about its own connected clients.

Redis allows events to be distributed across the server instances.

## 10.2 Redis Pub/Sub for Native WebSocket

The native WebSocket implementation uses the Redis channel:

```text
krikbuzz:ws
```

When a match event is published, the connected backend instances receive the event and distribute it to their connected native WebSocket clients.

## 10.3 Redis Distributed Locking

The simulator uses a Redis lock with a match-specific key:

```text
simulation:lock:<matchId>
```

The lock prevents multiple server instances from simultaneously generating deliveries for the same match.

## 10.4 Distributed Architecture

```mermaid
flowchart TB
    SIM[Simulator Coordination]

    subgraph INSTANCES["Backend Instances"]
        A[Server 1]
        B[Server 2]
    end

    R[(Redis)]

    A <--> R
    B <--> R

    SIM --> R

    A --> F1[Connected Fans]
    B --> F2[Connected Fans]

    R -->|Pub/Sub| A
    R -->|Pub/Sub| B
```

## 10.5 Important Difference: MongoDB vs Redis

| MongoDB | Redis |
|---|---|
| Persistent storage | Fast in-memory coordination and messaging |
| Stores match and ball records | Distributes live events |
| Supports historical replay | Supports cross-instance communication |
| Stores user and prediction data | Stores simulator lock state |
| Data survives server restarts | Lock and Pub/Sub state have different persistence characteristics |

Redis Pub/Sub is not a replacement for persistent event storage.

MongoDB is used to recover historical deliveries after a client disconnects.

---

# 11. Prediction System

The prediction feature allows fans to predict the number of runs scored in the next over.

It makes the live match interactive.

## 11.1 Prediction Buckets

Fans choose one of three options:

| Bucket | Predicted Runs |
|---|---|
| 0–5 | Low-scoring over |
| 6–10 | Medium-scoring over |
| 11+ | High-scoring over |

## 11.2 Prediction Rules

- A fan submits a prediction for an upcoming over.
- Each fan is allowed one prediction per over.
- Predictions are locked when the over begins.
- Predictions cannot be modified after the lock.
- Results are evaluated after the over completes.

## 11.3 Scoring Rules

| Result | Points |
|---|---:|
| Exact bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect non-adjacent bucket | 0 |

Example:

A fan predicts `6–10`, and the actual over contains 8 runs.

The prediction is exact, so the fan receives 10 points.

## 11.4 Prediction Flow

```mermaid
flowchart TD
    A[Fan Opens Prediction UI]
    A --> B[Select Next Over]
    B --> C[Choose Run Bucket]
    C --> D[Submit Prediction]
    D --> E[Backend Validates User and Over]
    E --> F{Prediction Allowed?}
    F -->|No| G[Reject Request]
    F -->|Yes| H[Store Prediction]
    H --> I[Over Starts]
    I --> J[Lock Predictions]
    J --> K[Over Completes]
    K --> L[Calculate Actual Runs]
    L --> M[Evaluate Prediction]
    M --> N[Award Points]
    N --> O[Update Leaderboard]

```

## 11.5 Leaderboard

The leaderboard ranks fans according to their accumulated prediction points.

It can display:

- User rank.
- User name.
- Total points.
- Correct predictions.
- Prediction performance.

The leaderboard is specific to the match.

---

# 12. Fan Chat and Rate Limiting

Fan chat allows users to communicate during a live match.

Authenticated users can submit messages through the chat API.

## 12.1 Chat API

```http
POST /api/matches/:id/chat
```

Example request:

```json
{
  "text": "What a fantastic boundary!"
}
```

## 12.2 Chat Processing Flow

```mermaid
sequenceDiagram
    participant F as Fan
    participant API as Express API
    participant AUTH as Authentication
    participant RL as Rate Limiter
    participant AI as Gemini Moderation
    participant DB as MongoDB
    participant WS as Realtime Server

    F->>API: Submit Chat Message
    API->>AUTH: Verify JWT
    AUTH->>RL: Check Message Limit
    RL->>AI: Moderate Message
    AI-->>RL: Moderation Result

    alt Message Accepted
        RL->>DB: Store Message
        DB-->>WS: Stored Message
        WS-->>F: Broadcast Message
    else Message Rejected
        RL-->>F: HTTP 422
    end
```

## 12.3 Rate Limiting

The chat system limits messages to:

```text
5 messages per 10 seconds
```

This reduces spam and excessive requests.

## 12.4 AI Moderation

Gemini is used to evaluate submitted messages.

If a message is considered abusive or inappropriate, the backend rejects it with HTTP `422`.

Moderation is performed before the message is broadcast.

---

# 13. AI Integration

Google Gemini is integrated using the `@google/genai` SDK.

The AI layer provides four important capabilities:

1. Ball-by-ball commentary.
2. Ask the Match.
3. Chat moderation.
4. AI innings summaries.

AI processing is separated from core live match delivery wherever possible.

## 13.1 AI Commentary

The commentary service generates a short description for an individual delivery.

### Input Data

The service uses verified delivery fields such as:

- Batter.
- Bowler.
- Runs.
- Extra type.
- Wicket.
- Dismissal type.

### Processing Flow

```mermaid
flowchart TD
    A[New Ball Generated]
    A --> B[Persist Verified Ball]
    B --> C[Publish Live Ball Event]
    B --> D[Trigger Commentary Service]
    D --> E[Build Prompt from Ball Fields]
    E --> F[Gemini API]
    F --> G[Generate Commentary]
    G --> H[Save Commentary]
    H --> I[Display Commentary]
```

Commentary generation runs asynchronously so that a slow AI response does not delay the live ball feed.

## 13.2 Ask the Match

Ask the Match allows users to ask questions in natural language.

Example questions:

- How many runs has the team scored?
- Who scored the most boundaries?
- How many wickets have fallen?
- How many runs were scored in the last over?

### Data Grounding

The backend does not depend on Gemini to independently calculate match statistics.

Instead, it retrieves stored ball records from MongoDB and calculates the relevant match statistics.

The `buildInningsSummaryStats` logic aggregates information including:

- Batting statistics.
- Bowling statistics.
- Boundaries.
- Extras.
- Over totals.

It also includes the last 12 deliveries and saved innings summaries.

### Ask the Match Flow

```mermaid
sequenceDiagram
    participant U as User
    participant API as Ask API
    participant DB as MongoDB
    participant STATS as Stats Builder
    participant AI as Gemini

    U->>API: Submit Match Question
    API->>DB: Retrieve Stored Ball Records
    DB-->>API: Match Data
    API->>STATS: Calculate Match Statistics
    STATS-->>API: Structured Match Context
    API->>AI: Question + Verified Context
    AI-->>API: Generated Answer

    alt Sufficient Data
        API-->>U: Answer
    else Insufficient Data
        API-->>U: Clear Refusal
    end
```

### Preventing AI Hallucinations

The system uses the following safeguards:

1. Retrieve statistics from MongoDB.
2. Calculate important numbers in backend code.
3. Provide structured information to Gemini.
4. Instruct the model to answer only from the provided context.
5. Use the exact sentinel `INSUFFICIENT_DATA` when information is unavailable.
6. Map that sentinel to a clear refusal in the controller.

The goal is to prevent the model from inventing scores or match statistics.

## 13.3 AI Innings Summary

At the end of an innings, the application can generate an AI summary.

The summary request asks Gemini to return strict JSON containing exactly three highlights.

The highlights must be based on computed match statistics.

If Gemini is unavailable or returns invalid JSON, the application uses a deterministic statistics-only fallback.

This provides a fallback that does not depend on the availability of the AI provider.

## 13.4 AI Failure Handling

External AI services can fail because of:

- API quota limits.
- Network failures.
- Model availability.
- Request timeouts.
- Invalid responses.

The application should keep live match functionality independent of AI availability.

The deterministic innings summary fallback is one example of this approach.

---

# 14. PWA and Offline Architecture

Krikbuzz Live includes Progressive Web App functionality.

A PWA allows a web application to behave more like an installable application on supported devices.

## 14.1 PWA Components

| Component | Responsibility |
|---|---|
| Web Manifest | Defines application metadata and installation settings |
| Service Worker | Handles caching and offline requests |
| Browser Storage | Supports locally available application data |
| Browser Notifications | Displays supported match notifications |
| Web Speech API | Provides speech input for Ask the Match |

## 14.2 Offline Scorecard Fallback

The application includes a service worker and offline scorecard fallback.

The objective is to allow users to access the most recently available scorecard when the network is unavailable.

Offline data may be stale, so the interface should distinguish cached information from live information.

## 14.3 Wicket Notifications

Browser notifications can alert users when a wicket event occurs.

The browser requires notification permission before showing notifications.

## 14.4 Voice Ask the Match

The Web Speech API is used for voice input.

The general flow is:

```mermaid
flowchart TD
    A[User Activates Voice Input]
    A --> B[Browser Speech Recognition]
    B --> C[Convert Speech to Text]
    C --> D[Send Question to Ask API]
    D --> E[Backend Retrieves Match Context]
    E --> F[Gemini Generates Answer]
    F --> G[Display Answer]
```

Speech recognition availability depends on browser and device support.

---

# 15. API Architecture

The backend exposes REST APIs for authentication, match information, predictions, chat, AI questions and simulator control.

## 15.1 API Contract

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/signup` | Public | Register a fan |
| POST | `/api/auth/login` | Public | Authenticate user |
| GET | `/api/matches` | Public | Retrieve matches |
| GET | `/api/matches/:id/balls?since=<seq>` | Public | Retrieve balls after sequence |
| POST | `/api/matches/:id/predictions` | Bearer | Submit prediction |
| GET | `/api/matches/:id/leaderboard` | Public | Retrieve leaderboard |
| POST | `/api/matches/:id/chat` | Bearer | Submit moderated chat message |
| POST | `/api/matches/:id/ask` | Bearer | Ask a match question |
| POST | `/api/matches/:id/simulate` | Admin | Generate one delivery |
| POST | `/api/matches/:id/simulator/start` | Admin | Start simulator |
| POST | `/api/matches/:id/simulator/stop` | Admin | Stop simulator |

## 15.2 Authentication Response

Successful authentication returns:

```json
{
  "token": "JWT_TOKEN",
  "user": {
    "name": "Fan",
    "email": "fan@example.com"
  }
}
```

## 15.3 Prediction Request

```json
{
  "innings": 1,
  "over": 15,
  "bucket": "6-10"
}
```

## 15.4 Ask the Match Request

```json
{
  "question": "How many runs has the team scored?"
}
```

## 15.5 Ask the Match Response

```json
{
  "answer": "The team has scored the runs recorded in the current match statistics."
}
```

The actual response depends on the available match data.

---

# 16. Database Architecture

MongoDB is used for persistent storage, and Mongoose provides schema definitions and database interaction.

The application uses a MongoDB replica-set connection because its database operations include Mongoose transactions.

## 16.1 Main Data Entities

| Entity | Purpose |
|---|---|
| User | User identity, credentials and role |
| Match | Match metadata and match state |
| Ball | Individual delivery information |
| Prediction | User predictions and results |
| Chat Message | Match-specific fan messages |
| Commentary | AI-generated commentary |
| Innings Summary | Saved innings highlights |

## 16.2 Conceptual Entity Relationship

```mermaid
erDiagram
    USER ||--o{ PREDICTION : submits
    USER ||--o{ CHAT_MESSAGE : sends
    MATCH ||--o{ BALL : contains
    MATCH ||--o{ PREDICTION : receives
    MATCH ||--o{ CHAT_MESSAGE : contains
    MATCH ||--o{ COMMENTARY : has
    MATCH ||--o{ INNINGS_SUMMARY : produces
    BALL ||--o| COMMENTARY : generates
```

This is a conceptual relationship diagram. Actual schema field names and references should be verified against the Mongoose models.

## 16.3 Why MongoDB Transactions?

Transactions allow related database operations to be committed together.

This is useful when a business operation updates multiple related records and those changes must remain consistent.

MongoDB transactions require a supported replica-set or sharded-cluster deployment.

---

# 17. Deployment Architecture

The frontend and backend are deployed independently.

| Component | Deployment |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| Redis | Configured Redis service |
| AI | Google Gemini API |

## 17.1 Deployment Flow

```mermaid
flowchart TB
    U[Users]
    V[Vercel Frontend]
    R[Render Backend]
    M[(MongoDB Atlas)]
    RED[(Redis)]
    G[Gemini API]

    U --> V
    V -->|REST + Realtime| R
    R --> M
    R <--> RED
    R --> G
```

## 17.2 Environment Configuration

Sensitive configuration is stored in environment variables.

Important server variables:

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection |
| `REDIS_URL` | Redis connection |
| `JWT_SECRET` | JWT signing secret |
| `GEMINI_API_KEY` | Gemini authentication |
| `GEMINI_MODEL` | Gemini model configuration |
| `CLIENT_URL` | Frontend origin |
| `ADMIN_EMAIL` | Initial admin email |
| `ADMIN_PASSWORD` | Initial admin password |
| `DEMO_SIMULATOR_INTERVAL_MS` | Simulator interval |

The frontend uses:

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend API base URL |

Secrets must never be committed to the public repository.

---

# 18. Scalability and Performance

A real-time application faces different challenges from a normal request-response application.

Krikbuzz Live considers the following bottlenecks when scaling to a large number of concurrent fans.

## 18.1 WebSocket Fan-Out

A single Node.js process has limits on:

- Available memory.
- File descriptors.
- CPU capacity.
- Event-loop processing.
- Network bandwidth.

At 100,000 concurrent connections, a single instance may become overloaded.

### Solution

- Scale horizontally across multiple instances.
- Use a load balancer.
- Distribute events through Redis Pub/Sub.
- Consider dedicated WebSocket gateways or edge fan-out nodes.
- Serialize each ball event once and reuse its payload.

## 18.2 Reconnection Thundering Herd

A temporary network failure can disconnect thousands of fans simultaneously.

When they reconnect, each client may request missed balls from MongoDB.

This can create a sudden increase in database reads.

### Solution

Maintain a recent-ball ring buffer in memory or Redis.

For example, keep the most recent 240 deliveries available for quick replay.

Use MongoDB for older historical events.

This reduces repeated database queries during reconnection spikes.

## 18.3 AI API Limits

Gemini has request quotas, rate limits and latency.

A high volume of chat messages or commentary requests can exceed available capacity.

### Solution

- Use a fast local profanity and regex pre-filter.
- Process AI tasks asynchronously.
- Use queues and backpressure.
- Apply timeouts and retry policies carefully.
- Keep core live score delivery independent of AI processing.

## 18.4 Database Query Optimization

Repeatedly scanning all ball records for every match request is expensive.

### Solution

- Add appropriate indexes.
- Cache computed scorecards.
- Update aggregate statistics incrementally.
- Avoid unnecessary full-collection reads.
- Use Redis for frequently accessed data where appropriate.

## 18.5 Scaling Diagram

```mermaid
flowchart TB
    USERS[100,000 Concurrent Fans]
    LB[Load Balancer]

    USERS --> LB

    LB --> S1[Backend Instance 1]
    LB --> S2[Backend Instance 2]
    LB --> S3[Backend Instance 3]

    S1 <--> R[(Redis)]
    S2 <--> R
    S3 <--> R

    S1 --> DB[(MongoDB)]
    S2 --> DB
    S3 --> DB

    S1 --> AI[AI Worker / Queue]
    S2 --> AI
    S3 --> AI
```

The diagram illustrates a potential scaling design, not a claim that every component is already deployed in this configuration.

---

# 19. Testing and Verification

Testing is important for ensuring that the real-time application behaves correctly.

The project provides several verification commands.

## 19.1 Server Unit Tests

```bash
cd server
npm test
```

The project README documents 13 tests across 7 suites.

## 19.2 Live Contract Test

```bash
cd server
npm run test:contract
```

The contract test verifies live HTTP and WebSocket behavior with 50 clients.

## 19.3 Frontend Linting

```bash
cd client
npm run lint
```

## 19.4 Production Build

```bash
cd client
npm run build
```

## 19.5 Important Scenarios to Verify

| Test Scenario | Expected Behavior |
|---|---|
| Fan signup | User is created with fan role |
| Invalid login | Authentication is rejected |
| Unauthorized admin request | Access is denied |
| New ball generation | Ball is stored and broadcast |
| Client disconnection | Last sequence is retained |
| Client reconnection | Missed balls are replayed |
| Duplicate event | Client does not process it twice |
| Multiple instances | Both instances receive distributed events |
| Duplicate simulator attempt | Redis lock prevents concurrent simulation |
| Duplicate prediction | Second prediction is rejected |
| Locked prediction | Changes after over start are rejected |
| Abusive chat | Message is rejected with HTTP 422 |
| Missing AI context | Ask the Match returns a refusal |
| Gemini unavailable | Core live feed remains operational |

---

# 20. Important Engineering Decisions

## 20.1 Why Use Both REST and WebSockets?

REST APIs are suitable for normal operations such as login, retrieving match information and submitting predictions.

WebSockets are suitable for continuous server-to-client updates.

Separating these responsibilities avoids repeatedly polling the backend for every new delivery.

## 20.2 Why Use MongoDB and Redis Together?

MongoDB provides durable storage and historical event recovery.

Redis provides fast cross-instance messaging and distributed coordination.

They solve different problems and complement each other.

## 20.3 Why Use Sequence Numbers?

Network connections can fail, messages can be duplicated, and events may arrive during replay.

Sequence numbers provide a deterministic way to identify missing events and maintain delivery order.

## 20.4 Why Keep AI Asynchronous?

AI API calls can be slower than database operations and real-time broadcasting.

If the live scoreboard waits for AI commentary, users may experience unnecessary delays.

Therefore, the ball event should be persisted and broadcast independently of commentary generation.

## 20.5 Why Use a Distributed Simulator Lock?

When multiple backend instances run the same application, each instance could otherwise start its own simulator.

A distributed lock ensures only one instance owns simulation for a given match at a time.

---

# 21. Future Improvements

Potential future enhancements include:

- More extensive load testing with larger numbers of concurrent WebSocket clients.
- Dedicated event-processing workers.
- Better monitoring and observability.
- Advanced caching for match statistics.
- More efficient AI request scheduling.
- Improved offline scorecard synchronization.
- More reliable push notification delivery.
- Voice responses using text-to-speech.
- More advanced match analytics.
- Automated recovery and failover strategies.

These are improvement areas rather than claims about the current implementation.

---

# 22. Conclusion

Krikbuzz Live combines real-time communication, persistent event storage, distributed messaging and AI-powered functionality to create an interactive cricket match experience.

Its architecture focuses on five important engineering principles:

1. **Reliable delivery:** Sequence numbers and replay recover missed match events.
2. **Distributed communication:** Redis allows multiple backend instances to exchange real-time events.
3. **Persistent state:** MongoDB stores match information and historical deliveries.
4. **Grounded AI:** Gemini receives verified match context instead of independently inventing statistics.
5. **Scalability:** Horizontal scaling, caching and asynchronous AI processing provide a path toward handling larger audiences.

The system is designed to keep core cricket updates responsive while supporting interactive features and AI-powered experiences.