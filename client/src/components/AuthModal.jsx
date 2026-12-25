import { useEffect, useState } from "react";
import { X, Eye, EyeOff, Loader2, Shield, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../services/api";

function AuthModalContent({ authModal, closeAuthModal, login, signup, showToast }) {
  const [mode, setMode] = useState(authModal.mode || "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeAuthModal]);

  const isSignup = mode === "signup";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    if (isSignup) {
      if (!name.trim()) {
        setError("Please enter your name.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
    }

    try {
      setSubmitting(true);
      if (isSignup) {
        const user = await signup({
          name: name.trim(),
          email: cleanEmail,
          password,
        });
        showToast(`Welcome to Krikbuzz Live, ${user.name}!`, "success");
      } else {
        const user = await login({ email: cleanEmail, password });
        showToast(
          user.role === "admin"
            ? `Signed in as Admin (${user.name})`
            : `Welcome back, ${user.name}!`,
          "success"
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Authentication failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="absolute inset-0 bg-[#020a07]/80 backdrop-blur-sm"
        onClick={closeAuthModal}
      />

      <div className="animate-sheet-up pb-safe relative z-10 w-full max-w-md overflow-hidden rounded-t-3xl border border-[#72b296]/25 bg-[#0c261e] shadow-2xl sm:rounded-3xl sm:pb-0">
        <div className="flex justify-center pt-3 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[#f2c96b]/40" />
        </div>

        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="gold-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase">
                <Sparkles size={11} />
                Krikbuzz Live
              </span>
              <h2
                id="auth-modal-title"
                className="mt-2 font-display text-3xl font-extrabold text-white uppercase italic"
              >
                {isSignup ? "Join the Match" : "Welcome Back"}
              </h2>
              <p className="mt-1 text-xs text-[#98b4a8] sm:text-sm">
                {authModal.reason ||
                  (isSignup
                    ? "Predict overs, chat live & unlock Ask AI."
                    : "Sign in to predict, chat live & ask AI.")}
              </p>
            </div>
            <button
              type="button"
              onClick={closeAuthModal}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#133a2d] text-[#cfe0d9] transition hover:bg-[#1a4d3d] hover:text-white"
              aria-label="Close sign in dialog"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 rounded-full border border-[#72b296]/20 bg-[#061a14] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`min-h-[40px] rounded-full text-sm font-bold transition ${
                !isSignup
                  ? "bg-white text-[#061a14] shadow"
                  : "text-[#98b4a8] hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError("");
              }}
              className={`min-h-[40px] rounded-full text-sm font-bold transition ${
                isSignup
                  ? "bg-white text-[#061a14] shadow"
                  : "text-[#98b4a8] hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {isSignup && (
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                  Full Name
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="min-h-[46px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-4 text-sm text-white placeholder-[#5d7d70] outline-none transition focus:border-[#f2c96b]"
                  required
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                Email Address
              </label>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[46px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-4 text-sm text-white placeholder-[#5d7d70] outline-none transition focus:border-[#f2c96b]"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? "At least 8 characters" : "Enter password"}
                  className="min-h-[46px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] pr-11 pl-4 text-sm text-white placeholder-[#5d7d70] outline-none transition focus:border-[#f2c96b]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#98b4a8] hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="gold-pill flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-sm font-extrabold uppercase tracking-wide transition hover:brightness-105 disabled:opacity-60"
            >
              {submitting && <Loader2 size={16} className="animate-spin" />}
              {isSignup ? "Create Fan Account" : "Sign In"}
            </button>
          </form>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#7fa093]">
            <Shield size={12} />
            Secured with JWT · Public signups receive fan role
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AuthModal() {
  const { authModal, closeAuthModal, login, signup } = useAuth();
  const { showToast } = useToast();

  if (!authModal.open) return null;

  return (
    <AuthModalContent
      key={authModal.mode || "login"}
      authModal={authModal}
      closeAuthModal={closeAuthModal}
      login={login}
      signup={signup}
      showToast={showToast}
    />
  );
}
