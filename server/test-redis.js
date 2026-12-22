import { io } from "socket.io-client";

const matchId = "demo";
const token = process.env.TEST_TOKEN;

if (!token) {
  console.error("TEST_TOKEN is missing");
  process.exit(1);
}

const clients = [
  io("http://localhost:5000", {
    query: { matchId, since: "0" },
    transports: ["websocket"]
  }),
  io("http://localhost:5001", {
    query: { matchId, since: "0" },
    transports: ["websocket"]
  })
];

const ready = [false, false];
let testStarted = false;

clients.forEach((client, index) => {
  client.on("connect", () => {
    console.log(`Client ${index + 1} connected`);
  });

  client.on("replay-complete", async () => {
    console.log(`Client ${index + 1} replay complete`);
    ready[index] = true;

    if (ready.every(Boolean) && !testStarted) {
      testStarted = true;

      try {
        const response = await fetch(
          "http://localhost:5000/api/matches/demo/chat",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              text: "Testing Redis cross-server messaging"
            })
          }
        );

        console.log("POST status:", response.status);
        console.log("POST response:", await response.json());
      } catch (error) {
        console.error("Request failed:", error.message);
      }
    }
  });

  client.on("chat", (data) => {
    console.log(`Client ${index + 1} received chat:`, data.text);
  });

  client.on("connect_error", (error) => {
    console.error(`Client ${index + 1} error:`, error.message);
  });
});

setTimeout(() => {
  clients.forEach((client) => client.close());
  process.exit(0);
}, 15000);