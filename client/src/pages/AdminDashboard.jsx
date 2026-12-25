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
  CalendarClock,
  Ban,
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
  const [scheduledAt, setScheduledAt] = useState("");
  const [venue, setVenue] = useState("");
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
        ...(scheduledAt ? { scheduledAt: new Date(scheduledAt).toISOString() } : {}),
        ...(venue.trim() ? { venue: venue.trim() } : {}),
      });
      showToast(
        scheduledAt
          ? `Match "${cleanId}" scheduled!`
          : `Match "${cleanId}" created (${maxOvers} overs)!`,
        "success"
      );
      setMatchId("");
      setTeam1("");
      setTeam2("");
      setScheduledAt("");
      setVenue("");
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
        showToast(`Stopped auto-sim for #${m.matchId}`, "info");
      } else {
        await startSimulatorApi(m.matchId, 2500);
        showToast(`Auto-sim started for #${m.matchId}`, "success");
      }
      loadMatches();
    } catch (err) {
      showToast(getErrorMessage(err, "Unable to toggle simulator."), "error");
    } finally {
      setBusyMatch("");
    }
  };

  const handleToggleStatus = async (m, forcedStatus) => {
    const nextStatus =
      forcedStatus || (m.status === "live" ? "completed" : "live");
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
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="stadium-card rounded-3xl p-7">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#f2c96b]/20 text-[#f2c96b]">
            <Lock size={26} />
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white uppercase">
            Admin Access Only
          </h1>
          <p className="mt-2 text-sm text-[#98b4a8]">
            {isAuthenticated
              ? "Your account has fan permissions. Sign in with an admin account to manage matches."
              : "Sign in with administrator credentials to open Match Studio."}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() =>
                openAuthModal("login", "Sign in with an admin account.")
              }
              className="gold-pill min-h-[46px] rounded-full px-6 text-sm font-bold"
            >
              Sign In as Admin
            </button>
            <Link
              to="/"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#72b296]/30 px-6 text-sm font-semibold text-[#e4efe9] hover:bg-[#133b2e]"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="gold-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase">
            <ShieldCheck size={12} />
            Administrator
          </span>
          <h1 className="mt-2.5 font-display text-4xl font-extrabold text-white uppercase">
            Match Studio
          </h1>
          <p className="mt-1 text-xs text-[#98b4a8] sm:text-sm">
            Launch matches, control server-side simulation & manage lifecycle.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMatches}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#f2c96b]/35 bg-[#0c261e] px-4 text-xs font-semibold text-[#f2c96b] hover:border-[#f2c96b]"
        >
          <RefreshCw size={13} />
          Sync
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-4">
          <div className="stadium-card rounded-3xl p-5">
            <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold text-white uppercase">
              <PlusCircle size={18} className="text-[#f2c96b]" />
              Create Match
            </h2>
            <p className="mt-1 text-xs text-[#98b4a8]">
              Starts live at Over 1.1 with auto-assigned squads.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                  Match ID
                </label>
                <input
                  type="text"
                  value={matchId}
                  onChange={(e) => setMatchId(e.target.value)}
                  placeholder="ind-eng-t20"
                  className="min-h-[44px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-3.5 text-sm text-white placeholder-[#5d7d70] outline-none focus:border-[#f2c96b]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                    Team 1
                  </label>
                  <input
                    type="text"
                    value={team1}
                    onChange={(e) => setTeam1(e.target.value)}
                    placeholder="India"
                    className="min-h-[44px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-3.5 text-sm text-white placeholder-[#5d7d70] outline-none focus:border-[#f2c96b]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                    Team 2
                  </label>
                  <input
                    type="text"
                    value={team2}
                    onChange={(e) => setTeam2(e.target.value)}
                    placeholder="England"
                    className="min-h-[44px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-3.5 text-sm text-white placeholder-[#5d7d70] outline-none focus:border-[#f2c96b]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                  Overs Per Innings
                </label>
                <select
                  value={maxOvers}
                  onChange={(e) => setMaxOvers(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-3.5 text-sm text-white outline-none focus:border-[#f2c96b]"
                >
                  <option value={2}>2 overs (Quick Demo)</option>
                  <option value={5}>5 overs (T5 Blitz)</option>
                  <option value={10}>10 overs (T10)</option>
                  <option value={20}>20 overs (T20)</option>
                  <option value={50}>50 overs (ODI)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                  Schedule Date & Time (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="min-h-[44px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-3.5 text-sm text-white outline-none focus:border-[#f2c96b]"
                />
                <p className="mt-1 text-[10px] text-[#7fa093]">
                  Leave blank to start live immediately. Unstarted scheduled matches auto-cancel after their time passes.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#b7cec4] uppercase">
                  Venue (Optional)
                </label>
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Wankhede Stadium, Mumbai"
                  className="min-h-[44px] w-full rounded-2xl border border-[#72b296]/25 bg-[#061a14] px-3.5 text-sm text-white placeholder-[#5d7d70] outline-none focus:border-[#f2c96b]"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                >
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="gold-pill flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-sm font-extrabold uppercase tracking-wide transition hover:brightness-105 disabled:opacity-60"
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

        <section className="lg:col-span-8">
          <div className="stadium-card rounded-3xl p-4 sm:p-5">
            <h2 className="font-display text-2xl font-extrabold text-white uppercase">
              Matches ({matches.length})
            </h2>
            <p className="mt-1 text-xs text-[#98b4a8]">
              Server-side simulators persist even when you close the browser.
            </p>

            {loading ? (
              <div className="mt-4 space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="skeleton h-24 rounded-2xl" />
                ))}
              </div>
            ) : matches.length === 0 ? (
              <p className="mt-6 text-sm text-[#87a699]">
                No matches yet. Launch one from the form.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {matches.map((m) => {
                  const score = m.score || {};
                  const isLive = m.status === "live";
                  const isScheduled = m.status === "scheduled";
                  const isCancelled = m.status === "cancelled";
                  const busy = busyMatch === m.matchId;

                  return (
                    <div
                      key={m.matchId}
                      className="stadium-subcard flex flex-col gap-3 rounded-2xl p-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex -space-x-2">
                          <TeamAvatar name={m.team1} size="sm" />
                          <TeamAvatar name={m.team2} size="sm" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-display text-lg font-extrabold text-white uppercase">
                              {m.team1} vs {m.team2}
                            </p>
                            <span className="rounded-full bg-[#133b2e] px-2 py-0.5 font-mono text-[10px] text-[#c4d8cf]">
                              #{m.matchId}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                isLive
                                  ? "bg-[#f2c96b]/20 text-[#f2c96b]"
                                  : isScheduled
                                  ? "bg-sky-500/20 text-sky-200"
                                  : isCancelled
                                  ? "bg-rose-500/20 text-rose-200"
                                  : "bg-white/10 text-[#98b4a8]"
                              }`}
                            >
                              {m.status}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-xs text-[#f2c96b]">
                            Inn {m.innings || 1} · {score.runs ?? m.totalRuns ?? 0}/
                            {score.wickets ?? m.wickets ?? 0} ({score.overs ?? "0.0"}/
                            {m.maxOvers || 20} ov)
                            {m.result ? ` · ${m.result}` : ""}
                          </p>
                          {m.scheduledAt && (
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#98b4a8]">
                              <CalendarClock size={11} />
                              {new Date(m.scheduledAt).toLocaleString()}
                              {m.venue ? ` · ${m.venue}` : ""}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isLive && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSimulateOne(m.matchId)}
                              className="gold-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition hover:brightness-105 disabled:opacity-50"
                            >
                              <Zap size={13} />
                              Bowl
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleServerSim(m)}
                              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition disabled:opacity-50 ${
                                m.simulatorRunning
                                  ? "border-rose-400/50 bg-rose-500/20 text-rose-200"
                                  : "border-[#f2c96b]/45 bg-[#103227] text-[#f2c96b]"
                              }`}
                            >
                              {m.simulatorRunning ? (
                                <>
                                  <Square size={11} fill="currentColor" /> Stop
                                </>
                              ) : (
                                <>
                                  <Play size={11} fill="currentColor" /> Auto
                                </>
                              )}
                            </button>
                          </>
                        )}

                        {isScheduled ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleStatus(m, "live")}
                              className="gold-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition hover:brightness-105 disabled:opacity-50"
                            >
                              <Play size={11} fill="currentColor" /> Go Live
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleStatus(m, "cancelled")}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                            >
                              <Ban size={12} /> Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleStatus(m)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#72b296]/30 bg-[#103227] px-3.5 text-xs font-semibold text-[#e4efe9] hover:bg-[#174637] disabled:opacity-50"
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
                        )}

                        <Link
                          to={`/match/${encodeURIComponent(m.matchId)}`}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#72b296]/30 bg-[#103227] px-3.5 text-xs font-semibold text-[#f2c96b] hover:border-[#f2c96b]"
                        >
                          Open
                          <ExternalLink size={12} />
                        </Link>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(m)}
                          className="ml-auto inline-flex min-h-[38px] w-[38px] items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                          title="Delete match"
                          aria-label={`Delete match ${m.matchId}`}
                        >
                          <Trash2 size={14} />
                        </button>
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
