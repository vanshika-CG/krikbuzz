import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  TOKEN_KEY,
  USER_KEY,
  loginApi,
  signupApi,
  getMeApi,
  setUnauthorizedHandler,
} from "../services/api";

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(() => readStoredUser());
  const [authModal, setAuthModal] = useState({
    open: false,
    mode: "login",
    reason: "",
  });

  const persistAuth = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken("");
    setUser(null);
  }, []);

  const openAuthModal = useCallback((mode = "login", reason = "") => {
    setAuthModal({ open: true, mode, reason });
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false, reason: "" }));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      setAuthModal({
        open: true,
        mode: "login",
        reason: "Your session expired. Please sign in again.",
      });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Verify stored JWT and refresh user profile/role on app startup
  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (!storedToken) return;

    let active = true;
    getMeApi()
      .then(({ data }) => {
        if (!active || !data?.user) return;
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        setUser(data.user);
      })
      .catch(() => {
        // 401 is handled by interceptor; ignore transient network errors
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const { data } = await loginApi({ email, password });
      persistAuth(data.token, data.user);
      closeAuthModal();
      return data.user;
    },
    [persistAuth, closeAuthModal]
  );

  const signup = useCallback(
    async ({ name, email, password }) => {
      const { data } = await signupApi({ name, email, password });
      persistAuth(data.token, data.user);
      closeAuthModal();
      return data.user;
    },
    [persistAuth, closeAuthModal]
  );

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token && user),
    isAdmin: Boolean(token && user?.role === "admin"),
    login,
    signup,
    logout,
    authModal,
    openAuthModal,
    closeAuthModal,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
