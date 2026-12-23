import { useEffect, useState } from "react";
import { X, Eye, EyeOff, Loader2, Shield, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../services/api";

export default function AuthModal() {
  const { authModal, closeAuthModal, login, signup } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authModal.open) {
      setMode(authModal.mode || "login");
      setError("");
    }
  }, [authModal.open, authModal.mode]);

  useEffect(() => {
    if (!authModal.open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authModal.open, closeAuthModal]);

  if (!authModal.open) return null;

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
        const user = await signup({ name: name.trim(), email: cleanEmail, password });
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
      setName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(getErrorMessage(err, "Authentication failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        onClick={closeAuthModal}
      />

      <div className="animate-fade-up relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d1526] shadow-2xl">
        {/* Top Accent Strip */}
        <div className="h-1 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400" />

        <div className="p-6 sm:p-7">
          <div className="flex items-start justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <Sparkles size={12} />
                Krikbuzz Live Account
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold text-white">
                {isSignup ? "Create your account" : "Welcome back"}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {authModal.reason ||
                  (isSignup
                    ? "Predict overs, join moderated live chat & ask AI."
                    : "Sign in to predict, chat live, and unlock Ask AI.")}
              </p>
            </div>
            <button
              type="button"
              onClick={closeAuthModal}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              aria-label="Close sign in dialog"
            >
              <X size={18} />
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="mt-5 grid grid-cols-2 rounded-xl border border-slate-800 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                !isSignup
                  ? "bg-emerald-500 text-slate-950 shadow"
                  : "text-slate-400 hover:text-white"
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
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                isSignup
                  ? "bg-emerald-500 text-slate-950 shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {isSignup && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-300 uppercase">
                  Full Name
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Virat Fan"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-300 uppercase">
                Email Address
              </label>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-300 uppercase">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? "At least 8 characters" : "Enter your password"}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 py-2.5 pr-11 pl-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 size={16} className="animate-spin" />}
              {isSignup ? "Create Fan Account" : "Sign In"}
            </button>
          </form>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <Shield size={12} />
            Secured with JWT authentication. Public signups receive fan role.
          </p>
        </div>
      </div>
    </div>
  );
}
