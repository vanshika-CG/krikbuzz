import { useCallback, useEffect, useState } from "react";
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
  Trash2,
  Flag,
  RotateCcw,
} from "lucide-react";
import {
  getMatchesApi,
  createMatchApi,
  simulateBallApi,
  startSimulatorApi,
  stopSimulatorApi,
  updateMatchStatusApi,
  deleteMatchApi,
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
  const [maxOvers, setMaxOvers] = useState(5);
  const [busyMatch, setBusyMatch] = useState("");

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
    const timer = setTimeout(loadMatches, 0);
    const poll = setInterval(loadMatches, 6000);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
    };
  }, [loadMatches]);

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
        maxOvers: Number(maxOvers) || 5,
      });
      showToast(`Match "${cleanId}" created (${maxOvers} overs)!`, "success");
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

  const handleToggleServerSim = async (m) => {
    try {
      setBusyMatch(m.matchId);
      if (m.simulatorRunning) {
        await stopSimulatorApi(m.matchId);
        showToast(`Stopped server auto-sim for #${m.matchId}`, "info");
      } else {
        await startSimulatorApi(m.matchId, 2500);
        showToast(`Server auto-sim started for #${m.matchId}`, "success");
      }
      loadMatches();
    } catch (err) {
      showToast(getErrorMessage(err, "Unable to toggle simulator."), "error");
    } finally {
      setBusyMatch("");
    }
  };

  const handleToggleStatus = async (m) => {
    const nextStatus = m.status === "live" ? "completed" : "live";
    try {
      setBusyMatch(m.matchId);
      await updateMatchStatusApi(m.matchId, { status: nextStatus });
      showToast(`Match #${m.matchId} marked ${nextStatus}.`, "success");
      loadMatches();
    } catch (err) {
      showToast(getErrorMessage(err, "Unable to update status."), "error");
    } finally {
      setBusyMatch("");
    }
  };

  const handleDelete = async (m) => {
    if (
      !window.confirm(
        `Delete match "${m.matchId}" along with all its balls, predictions, and chat messages?`
      )
    ) {
      return;
    }
    try {
      setBusyMatch(m.matchId);
      await deleteMatchApi(m.matchId);
      showToast(`Deleted match #${m.matchId}.`, "info");
      loadMatches();
    } catch (err) {
      showToast(getErrorMessage(err, "Unable to delete match."), "error");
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
              ? "Your current account has fan permissions. Sign in with an admin account to create matches and control simulation."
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
            Create matches, run server-side auto-simulation, and manage match
            lifecycle.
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
              Starts immediately at Over 1.1 with full batting & bowling squads.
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

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  Overs Per Innings
                </label>
                <select
                  value={maxOvers}
                  onChange={(e) => setMaxOvers(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                >
                  <option value={2}>2 overs (Quick Demo)</option>
                  <option value={5}>5 overs (T5 Blitz)</option>
                  <option value={10}>10 overs (T10)</option>
                  <option value={20}>20 overs (T20)</option>
                  <option value={50}>50 overs (ODI)</option>
                </select>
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
              All Matches ({matches.length})
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Auto-simulation runs on the backend server so it persists across
              browser refreshes and tabs.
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
                  const isLive = m.status === "live";
                  const busy = busyMatch === m.matchId;

                  return (
                    <div
                      key={m.matchId}
                      className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-950/50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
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
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isLive
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-slate-800 text-slate-400"
                                }`}
                              >
                                {m.status}
                              </span>
                            </div>
                            <p className="mt-0.5 font-mono text-xs text-emerald-300">
                              Inn {m.innings || 1} · {score.runs ?? m.totalRuns ?? 0}/
                              {score.wickets ?? m.wickets ?? 0} ·{" "}
                              {score.overs ?? "0.0"}/{m.maxOvers || 20} ov
                              {m.result ? ` · ${m.result}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {isLive && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSimulateOne(m.matchId)}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                              >
                                <Zap size={12} />
                                Bowl
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleServerSim(m)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                                  m.simulatorRunning
                                    ? "border-rose-500/50 bg-rose-500/20 text-rose-200"
                                    : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                }`}
                              >
                                {m.simulatorRunning ? (
                                  <>
                                    <Square size={10} fill="currentColor" /> Stop
                                    Auto
                                  </>
                                ) : (
                                  <>
                                    <Play size={10} fill="currentColor" /> Start
                                    Auto
                                  </>
                                )}
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleStatus(m)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 disabled:opacity-50"
                            title={
                              isLive ? "Mark completed" : "Reopen as live"
                            }
                          >
                            {isLive ? (
                              <>
                                <Flag size={12} /> End
                              </>
                            ) : (
                              <>
                                <RotateCcw size={12} /> Reopen
                              </>
                            )}
                          </button>

                          <Link
                            to={`/match/${encodeURIComponent(m.matchId)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:border-emerald-500/50"
                          >
                            Open
                            <ExternalLink size={12} />
                          </Link>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(m)}
                            className="inline-flex items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                            title="Delete match"
                            aria-label={`Delete match ${m.matchId}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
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
