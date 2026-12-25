import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const TOKEN_KEY = "krikbuzz_token";
export const USER_KEY = "krikbuzz_user";

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    const isAuthEndpoint =
      url.includes("/auth/login") || url.includes("/auth/signup");

    if (status === 401 && !isAuthEndpoint && unauthorizedHandler) {
      unauthorizedHandler();
    }

    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = "Something went wrong.") => {
  return (
    error?.response?.data?.message ||
    (error?.code === "ECONNABORTED"
      ? "Request timed out. Please try again."
      : error?.message) ||
    fallback
  );
};

// Convenience API helpers matching backend routes
export const healthApi = () => api.get("/health");

// Auth
export const loginApi = (payload) => api.post("/auth/login", payload);
export const signupApi = (payload) => api.post("/auth/signup", payload);
export const getMeApi = () => api.get("/auth/me");

// Matches
export const getMatchesApi = () => api.get("/matches");
export const createMatchApi = (payload) => api.post("/matches", payload);
export const updateMatchStatusApi = (matchId, payload) =>
  api.patch(`/matches/${encodeURIComponent(matchId)}/status`, payload);
export const deleteMatchApi = (matchId) =>
  api.delete(`/matches/${encodeURIComponent(matchId)}`);
export const getBallsApi = (matchId, since = 0) =>
  api.get(`/matches/${encodeURIComponent(matchId)}/balls`, {
    params: { since },
  });

// Simulation (Admin)
export const simulateBallApi = (matchId) =>
  api.post(`/matches/${encodeURIComponent(matchId)}/simulate`);
export const startSimulatorApi = (matchId, intervalMs = 2500) =>
  api.post(`/matches/${encodeURIComponent(matchId)}/simulator/start`, {
    intervalMs,
  });
export const stopSimulatorApi = (matchId) =>
  api.post(`/matches/${encodeURIComponent(matchId)}/simulator/stop`);

// Predictions & Leaderboards
export const createPredictionApi = (matchId, payload) =>
  api.post(`/matches/${encodeURIComponent(matchId)}/predictions`, payload);
export const getMyPredictionsApi = (matchId) =>
  api.get(`/matches/${encodeURIComponent(matchId)}/predictions/me`);
export const getLeaderboardApi = (matchId) =>
  api.get(`/matches/${encodeURIComponent(matchId)}/leaderboard`);
export const getGlobalLeaderboardApi = () => api.get("/leaderboard");

// Chat & Ask Match AI
export const getChatMessagesApi = (matchId) =>
  api.get(`/matches/${encodeURIComponent(matchId)}/chat`);
export const sendChatMessageApi = (matchId, text) =>
  api.post(`/matches/${encodeURIComponent(matchId)}/chat`, { text });
export const askMatchApi = (matchId, question) =>
  api.post(`/matches/${encodeURIComponent(matchId)}/ask`, { question });

// Web Push Notifications (Wickets)
export const getPushPublicKeyApi = () => api.get("/push/public-key");
export const subscribePushApi = (payload) => api.post("/push/subscribe", payload);
export const unsubscribePushApi = (endpoint) =>
  api.delete("/push/unsubscribe", { data: { endpoint } });

export default api;
