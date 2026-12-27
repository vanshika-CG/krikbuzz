# Krikbuzz Live – System Architecture

## 1. Project Overview

Krikbuzz Live is a real-time cricket match platform that allows fans to follow live matches, receive ball-by-ball updates, predict runs for upcoming overs, participate in live chat, and ask AI-powered questions about the match.

The application is designed to deliver real-time updates, maintain match data, and provide an interactive experience for cricket fans.

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, JavaScript, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Real-time Communication | Socket.IO |
| Distributed Communication | Redis, Socket.IO Redis Adapter |
| AI Integration | Google Gemini API |
| Authentication | JWT, bcrypt |
| Deployment | Vercel, Render |

## 3. High-Level Architecture

The application follows a client-server architecture.

The React frontend communicates with the backend through REST APIs for regular operations and Socket.IO for real-time communication.

The backend manages authentication, match data, predictions, chat, and AI-related operations.

MongoDB stores persistent application data, while Redis Pub/Sub enables communication between multiple backend instances.

Gemini AI is integrated for AI-generated commentary, match-related questions, and chat moderation.

### Architecture Flow

```text
              USERS / FANS
                    |
                    v
             REACT FRONTEND
                    |
          +---------+---------+
          |                   |
          v                   v
       REST APIs          Socket.IO
          |                   |
          +---------+---------+
                    |
                    v
             NODE.JS / EXPRESS
                    |
       +------------+-------------+
       |            |             |
       v            v             v
    MongoDB       Redis        Gemini AI
   Database     Pub/Sub       Integration
       |            |
       |            v
       |       Multiple Backend
       |         Instances
       |
       v
   Persistent Data
```

## 4. Backend Architecture

The backend is responsible for business logic and communication with external services.

Its major responsibilities include:

- Authentication and authorization.
- Match and ball management.
- Real-time event broadcasting.
- Prediction processing and scoring.
- Leaderboard generation.
- Chat management and moderation.
- AI commentary and match-related questions.

The backend is organized into separate routes, controllers, services, models, middleware, and socket-handling modules to keep responsibilities manageable.

### Request Flow

1. The frontend sends an HTTP request.
2. Express receives the request through the appropriate route.
3. Middleware handles authentication, validation, and rate limiting where required.
4. The controller processes the request.
5. Services handle reusable business logic.
6. MongoDB is accessed when persistent data is required.
7. The backend returns a response to the frontend.

## 5. Authentication and Authorization

The application uses JWT-based authentication.

### Signup
- The user provides their name, email, and password.
- The password is hashed using bcrypt.
- The user information is stored in MongoDB.
- The backend returns an authentication token.

### Login
- The backend verifies the user's credentials.
- bcrypt compares the submitted password with the stored password hash.
- A JWT token is generated after successful authentication.

### Role-Based Authorization

The application supports different user roles, such as fans and administrators.

Protected routes use authentication and authorization middleware to ensure that users can only access operations permitted by their roles.

## 6. Live Match and Ball Simulation

Krikbuzz Live includes a ball simulator that continuously generates deliveries for the demo match.

The simulator:

1. Generates the next delivery.
2. Calculates the runs, wickets, and delivery information.
3. Assigns an increasing sequence number.
4. Stores the ball in MongoDB.
5. Updates the match state.
6. Broadcasts the new ball to connected clients.

Each ball has a sequence number that helps maintain ordering and recover missed events.

The scoreboard is updated using the incoming ball information.

Legal deliveries are counted when calculating overs. Wides and no-balls do not count as legal deliveries.

## 7. Real-Time Communication

Socket.IO is used to deliver live match updates to connected fans.

When a new ball is generated, the backend broadcasts the ball event to clients subscribed to the match.

Each ball event contains information such as:

- Match ID
- Sequence number
- Runs
- Wickets
- Over and ball information
- Delivery details

The frontend listens for these events and updates the live scoreboard and ball-by-ball feed.

## 8. Reconnection and Missed Event Recovery

Network disconnections can cause users to miss live match updates.

To handle this, the application uses sequence numbers.

### Reconnection Flow

1. The frontend remembers the sequence number of the last received ball.
2. If the connection is lost, the client attempts to reconnect.
3. The client sends its last received sequence number.
4. The backend retrieves all balls with a greater sequence number from MongoDB.
5. The missed balls are delivered in sequence order.
6. The client continues receiving live updates.

Example:

```text
Last received sequence: 25

Connection lost.

New balls generated:
26, 27, 28

Client reconnects:
since = 25

Backend returns:
26, 27, 28

Live updates resume.
```

The client should handle duplicate events and maintain sequence ordering to avoid processing the same ball more than once.

## 9. Redis and Horizontal Scaling

When an application runs on multiple backend instances, each Socket.IO server maintains its own connected clients.

Without a shared communication mechanism, a client connected to one instance may not receive events generated by another instance.

Krikbuzz Live uses Redis Pub/Sub with the Socket.IO Redis Adapter to support communication across backend instances.

### How It Works

1. A fan connects to a backend instance.
2. Another fan connects to a different backend instance.
3. A new match event is generated.
4. The Socket.IO Redis Adapter publishes and distributes the event across instances.
5. Connected clients receive the event through their respective servers.

Redis helps coordinate real-time event delivery across backend instances.

The Redis adapter does not replace MongoDB. MongoDB remains responsible for persistent storage.

## 10. Prediction System

Fans can predict the number of runs scored in the next over.

The available prediction buckets are:

- 0–5 runs
- 6–10 runs
- 11+ runs

### Prediction Rules

- Each fan can submit one prediction per over.
- Predictions are locked when the over starts.
- Fans cannot modify their predictions after the lock.
- Points are awarded after the over is completed.

### Scoring

| Prediction Result | Points |
|---|---:|
| Exact bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect non-adjacent bucket | 0 |

The leaderboard ranks fans based on their accumulated prediction points.

## 11. Fan Chat

Fans can communicate through match-specific chat.

The backend handles:

- Message submission.
- Message storage.
- Message broadcasting.
- Rate limiting.
- AI-based content moderation.

A rate-limiting mechanism restricts excessive messages. The chat moderation service uses Gemini AI to identify inappropriate content.

Messages that fail moderation are rejected instead of being broadcast.

## 12. AI Integration

Google Gemini is integrated into three major areas.

### AI Commentary

When a ball is generated, the system can generate a short commentary based on the available ball information.

Commentary generation should not block the live ball broadcasting process.

### Ask the Match

Fans can ask questions about the current match.

The backend retrieves relevant match information and provides it as context to Gemini.

The AI generates an answer based on the supplied information.

For questions that cannot be answered from available match data, the system should avoid inventing statistics.

### Chat Moderation

Gemini is used to evaluate chat messages before they are broadcast to other fans.

The moderation service helps identify inappropriate or abusive messages.

## 13. Database Design

MongoDB is used for persistent application data.

The main data entities include:

| Collection / Entity | Purpose |
|---|---|
| Users | User profiles, credentials and roles |
| Matches | Match information and scoreboard state |
| Balls | Ball-by-ball match information and sequence numbers |
| Predictions | User predictions and scoring information |
| Chat Messages | Fan chat messages |
| Commentary | AI-generated match commentary |

Mongoose is used to define schemas and interact with MongoDB.

## 14. Progressive Web App (PWA)

Krikbuzz Live supports installation as a Progressive Web App.

The PWA uses:

- A web app manifest.
- A service worker.
- Application-shell caching.

These features allow users to install the application on supported devices and provide an app-like experience.

Offline scorecard data caching and push notifications can be extended through service worker and browser storage capabilities.

## 15. Deployment Architecture

The frontend and backend are deployed separately.

- Frontend: Vercel.
- Backend: Render.
- Database: MongoDB Atlas.
- Distributed communication: Redis.

The frontend communicates with the deployed backend using configured API and Socket.IO URLs.

Environment variables are used for sensitive configuration such as database credentials, JWT secrets, Redis connection details, and Gemini API keys.

## 16. Scalability Considerations

The architecture considers the challenges of handling a large number of concurrent users.

Potential improvements include:

1. Horizontal scaling of backend instances.
2. Redis-based communication across instances.
3. Database indexing and query optimization.
4. Caching frequently accessed match information.
5. Background processing for AI commentary.
6. Monitoring CPU, memory, network and database performance.
7. Load testing to identify connection and broadcasting bottlenecks.

At high concurrency, WebSocket connection management, event fan-out, network bandwidth, database load, and external AI API quotas are important considerations.

## 17. Future Improvements

Potential future enhancements include:

- Push notifications for wickets.
- Improved offline scorecard support.
- Voice-based Ask the Match.
- More efficient AI processing.
- Better monitoring and observability.
- Advanced match analytics.
- Improved scalability for larger audiences.

## 18. Conclusion

Krikbuzz Live combines real-time communication, persistent storage, distributed messaging, and AI-powered features to create an interactive cricket experience.

The architecture separates frontend responsibilities, backend business logic, database storage, real-time communication, and AI processing to make the application easier to maintain and extend.