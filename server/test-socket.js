import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  query: {
    matchId: "demo",
    since: 0
  }
});

socket.on("connect", () => {
  console.log("Connected:", socket.id);
});

socket.on("ball", (data) => {
  console.log("NEW BALL:", data);
});

socket.on("replay-complete", (data) => {
  console.log("REPLAY FINISHED:", data);
});

socket.on("disconnect", () => {
  console.log("Disconnected");
});