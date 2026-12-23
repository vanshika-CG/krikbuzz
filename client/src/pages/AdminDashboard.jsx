import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  PlusCircle,
  Zap,
  Play,
  Square,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
} from "lucide-react";
import {
  getMatchesApi,
  createMatchApi,
  simulateBallApi,
  getErrorMessage,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import TeamAvatar from "../components/TeamAvatar";

export default function AdminDashboard() {
  const { isAuthenticated, isAdmin, openAuthModal } = useAuth();
  const { showToast } = useToast();

  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [matchId, setMatchId] = useState("");
  const [team1, setTeam1] = useState("");
  const [team2, setTeam2] = useState("");
  const [busyMatch, setBusyMatch] = useState("");
  const [autoMatchId, setAutoMatchId] = useState("");
  const timerRef = useRef(null);

  const loadMatches = useCallback(async () => {
    try {
      const { data } = await getMatchesApi();
      setMatches(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to load matches."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    if (!autoMatchId || !isAdmin) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(async () => {
      try {
        await simulateBallApi(autoMatchId);
        loadMatches();
      } catch (err) {
        if (err.response?.status !== 409) {
          setAutoMatchId("");
          showToast(getErrorMessage(err, "Auto-bowl stopped."), "error");
        }
      }
    }, 3200);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [autoMatchId, isAdmin, loadMatches, showToast]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");

    const cleanId = matchId.trim();
    const cleanT1 = team1.trim();
    const cleanT2 = team2.trim();

    if (!cleanId || !cleanT1 || !cleanT2) {
      setFormError("Match ID, Team 1, and Team 2 are all required.");
      return;
    }
    if (cleanT1.toLowerCase() === cleanT2.toLowerCase()) {
      setFormError("Both teams must be different.");
      return;
    }

    try {
      setCreating(true);
      await createMatchApi({
        matchId: cleanId,
        team1: cleanT1,
        team2: cleanT2,
      });
      showToast(`Match "${cleanId}" created and live!`, "success");
      setMatchId("");
      setTeam1("");
      setTeam2("");
      loadMatches();
    } catch (err) {
      setFormError(getErrorMessage(err, "Unable to create match."));
    } finally {
      setCreating(false);
    }
  };

  const handleSimulateOne = async (id) => {
    try {
      setBusyMatch(id);
      await simulateBallApi(id);
      showToast(`Ball bowled in #${id}`, "success", 2200);
      loadMatches();
    } catch (err) {
      showToast(getErrorMessage(err, "Unable to bowl next ball."), "error");
    } finally {
      setBusyMatch("");
    }
  };

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-800 bg-[#0d1526] p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <Lock size={26} />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {isAuthenticated
              ? "Your current account has fan permissions. Sign in with an admin account to create matches and trigger live ball simulation."
              : "Sign in with your administrator credentials to access the Krikbuzz Match Studio."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                openAuthModal("login", "Sign in with an admin account.")
              }
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
            >
              Sign In as Admin
            </button>
            <Link
              to="/"
              className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              Back to Matches
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <ShieldCheck size={13} />
            Administrator Console
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold text-white">
            Admin Match Studio
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Create new live matches and drive the real-time ball simulator.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMatches}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0d1526] px-3.5 py-2 text-xs font-semibold text-emerald-400 transition hover:border-emerald-500/40"
        >
          <RefreshCw size={14} />
          Sync Matches
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Create Match Form */}
        <section className="lg:col-span-4">
          <div className="rounded-2xl border border-slate-800/90 bg-[#0d1526]/90 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <PlusCircle size={18} className="text-emerald-400" />
              Create New Match
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Match starts immediately in <span className="text-emerald-300">live</span> status.
            </p>

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  Match ID
                </label>
                <input
                  type="text"
                  value={matchId}
                  onChange={(e) => setMatchId(e.target.value)}
                  placeholder="e.g. ind-eng-t20"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  Team 1 (Batting First)
                </label>
                <input
                  type="text"
                  value={team1}
                  onChange={(e) => setTeam1(e.target.value)}
                  placeholder="e.g. India"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  Team 2 (Bowling First)
                </label>
                <input
                  type="text"
                  value={team2}
                  onChange={(e) => setTeam2(e.target.value)}
                  placeholder="e.g. England"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {creating ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <PlusCircle size={16} />
                )}
                Launch Live Match
              </button>
            </form>
          </div>
        </section>

        {/* Match Controls */}
        <section className="lg:col-span-8">
          <div className="rounded-2xl border border-slate-800/90 bg-[#0d1526]/90 p-5">
            <h2 className="font-display text-lg font-bold text-white">
              Active Matches ({matches.length})
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Trigger manual deliveries or run auto-simulation while watching the
              Match Centre in another tab.
            </p>

            {loading ? (
              <div className="mt-5 space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="skeleton h-20 rounded-xl" />
                ))}
              </div>
            ) : matches.length === 0 ? (
              <p className="mt-6 text-sm text-slate-500">
                No matches found. Create one using the form.
              </p>
            ) : (
              <div className="mt-5 space-y-3">
                {matches.map((m) => {
                  const score = m.score || {};
                  const isAuto = autoMatchId === m.matchId;
                  return (
                    <div
                      key={m.matchId}
                      className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-950/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex -space-x-2">
                          <TeamAvatar name={m.team1} size="sm" />
                          <TeamAvatar name={m.team2} size="sm" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-sm font-bold text-white">
                              {m.team1} vs {m.team2}
                            </p>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                              #{m.matchId}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-xs text-emerald-300">
                            {score.runs ?? m.totalRuns ?? 0}/
                            {score.wickets ?? m.wickets ?? 0} ·{" "}
                            {score.overs ?? "0.0"} ov · CRR{" "}
                            {Number(score.runRate || 0).toFixed(2)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyMatch === m.matchId}
                          onClick={() => handleSimulateOne(m.matchId)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                        >
                          {busyMatch === m.matchId ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Zap size={13} />
                          )}
                          Bowl Ball
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setAutoMatchId(isAuto ? "" : m.matchId)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                            isAuto
                              ? "border-rose-500/50 bg-rose-500/20 text-rose-200"
                              : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                          }`}
                        >
                          {isAuto ? (
                            <>
                              <Square size={11} fill="currentColor" /> Stop
                            </>
                          ) : (
                            <>
                              <Play size={11} fill="currentColor" /> Auto
                            </>
                          )}
                        </button>

                        <Link
                          to={`/match/${encodeURIComponent(m.matchId)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500"
                        >
                          Open
                          <ExternalLink size={12} />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
