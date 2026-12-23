
import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:5000";

export const createMatchSocket = (matchId, since = 0) => {
  return io(SOCKET_URL, {
    query: {
      matchId,
      since: String(since),
    },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
  });
};
