import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Wifi,
  WifiOff,
  Sparkles,
  BarChart3,
  MessageSquare,
  Bot,
  Trophy,
  Zap,
  Play,
  Square,
  Loader2,
  ShieldCheck,
  ListChecks,
  Activity,
} from "lucide-react";
import {
  getMatchesApi,
  getBallsApi,
  getLeaderboardApi,
  simulateBallApi,
  getErrorMessage,
} from "../services/api";
import { createMatchSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  calculateScore,
  calculateMatchStats,
  getBallDisplay,
  groupBallsByOver,
  formatTime,
} from "../utils/cricket";
import TeamAvatar from "../components/TeamAvatar";
import BallBadge from "../components/BallBadge";
import OverChart from "../components/OverChart";
import PredictionPanel from "../components/PredictionPanel";
import ChatPanel from "../components/ChatPanel";
import AskMatchPanel from "../components/AskMatchPanel";
import LeaderboardTable from "../components/LeaderboardTable";

export default function MatchDetails() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [socketState, setSocketState] = useState("connecting"); // connecting | live | reconnecting
  const [incomingChat, setIncomingChat] = useState(null);

  // Tabs
  const [mainTab, setMainTab] = useState("commentary"); // commentary | overs | stats
  const [sideTab, setSideTab] = useState("predict"); // predict | chat | ask | board

  // Admin simulator controls
  const [simulating, setSimulating] = useState(false);
  const [autoBowl, setAutoBowl] = useState(false);

  const lastSeqRef = useRef(0);
  const replayingRef = useRef(true);
  const autoBowlTimerRef = useRef(null);

  const refreshMatchMeta = useCallback(async () => {
    try {
      const { data } = await getMatchesApi();
      const list = Array.isArray(data) ? data : [];
      const found = list.find(
        (item) => item.matchId === id || item._id === id
      );
      if (found) setMatch(found);
      return found;
    } catch {
      return null;
    }
  }, [id]);

  const refreshLeaderboard = useCallback(async (matchId) => {
    if (!matchId) return;
    try {
      const { data } = await getLeaderboardApi(matchId);
      setLeaderboard(Array.isArray(data?.leaderboard) ? data.leaderboard : []);
    } catch {
      // non-fatal
    }
  }, []);

  // Initial data load
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setBalls([]);
    setIncomingChat(null);
    setAutoBowl(false);
    lastSeqRef.current = 0;
    replayingRef.current = true;

    const load = async () => {
      try {
        const { data: matchList } = await getMatchesApi();
        const found = (Array.isArray(matchList) ? matchList : []).find(
          (item) => item.matchId === id || item._id === id
        );

        if (!found) {
          throw new Error("Match not found");
        }

        const [ballRes, lbRes] = await Promise.all([
          getBallsApi(found.matchId, 0),
          getLeaderboardApi(found.matchId).catch(() => ({
            data: { leaderboard: [] },
          })),
        ]);

        if (!active) return;

        const prevBalls = Array.isArray(ballRes.data?.balls)
          ? [...ballRes.data.balls].sort((a, b) => a.seq - b.seq)
          : [];

        const maxSeq = prevBalls.length
          ? Math.max(...prevBalls.map((b) => Number(b.seq) || 0))
          : 0;
        lastSeqRef.current = maxSeq;

        setMatch(found);
        setBalls(prevBalls);
        setLeaderboard(
          Array.isArray(lbRes.data?.leaderboard) ? lbRes.data.leaderboard : []
        );
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, "Unable to load match details."));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [id]);

  // Real-time Socket.IO connection
  useEffect(() => {
    const matchKey = match?.matchId;
    if (!matchKey) return;

    replayingRef.current = true;
    const socket = createMatchSocket(matchKey, lastSeqRef.current);

    socket.on("connect", () => {
      setSocketState("live");
    });

    socket.on("disconnect", () => {
      setSocketState("reconnecting");
    });

    socket.on("connect_error", () => {
      setSocketState("reconnecting");
    });

    socket.on("ball", (data) => {
      const seqNum = Number(data.seq) || 0;
      if (seqNum > lastSeqRef.current) {
        lastSeqRef.current = seqNum;
      }

      setBalls((prev) => {
        if (prev.some((b) => b.seq === data.seq)) return prev;
        return [...prev, data].sort((a, b) => a.seq - b.seq);
      });

      if (!replayingRef.current) {
        if (data.wicket) {
          showToast(
            `WICKET! Over ${data.over}.${data.ball}`,
            "wicket",
            4500
          );
        } else if (data.batsmanRuns === 6) {
          showToast(`MASSIVE SIX! Over ${data.over}.${data.ball}`, "success", 3200);
        }
      }

      // Refresh match metadata so startedOvers & currentOver stay exact for predictions,
      // and refresh leaderboard when an over completes
      refreshMatchMeta();
      if (data.legal && data.ball === 6) {
        setTimeout(() => refreshLeaderboard(matchKey), 800);
      }
    });

    socket.on("commentary", (data) => {
      const text = data.commentary || data.text || data.message;
      if (!text) return;

      setBalls((prev) => {
        const idx = prev.findIndex(
          (b) => Number(b.seq) === Number(data.seq)
        );
        if (idx === -1) return prev;
        const next = [...prev];
        next[idx] = { ...prev[idx], commentary: text };
        return next;
      });
    });

    socket.on("chat", (data) => {
      if (data?._id) {
        setIncomingChat({ ...data });
      }
    });

    socket.on("replay-complete", (data) => {
      replayingRef.current = false;
      if (Number(data?.lastSeq) > lastSeqRef.current) {
        lastSeqRef.current = Number(data.lastSeq);
      }
      refreshLeaderboard(matchKey);
    });

    return () => {
      socket.disconnect();
    };
  }, [match?.matchId, refreshMatchMeta, refreshLeaderboard, showToast]);

  // Admin: simulate single ball
  const matchKeyForSim = match?.matchId;
  const handleSimulateBall = useCallback(async () => {
    if (!matchKeyForSim || simulating) return;
    try {
      setSimulating(true);
      await simulateBallApi(matchKeyForSim);
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) {
        showToast("Another ball is currently generating — retrying shortly.", "info");
      } else {
        showToast(getErrorMessage(err, "Unable to bowl next ball."), "error");
        setAutoBowl(false);
      }
    } finally {
      setSimulating(false);
    }
  }, [matchKeyForSim, simulating, showToast]);

  // Admin: auto-bowl loop
  useEffect(() => {
    if (!autoBowl || !isAdmin || !match?.matchId || match?.status !== "live") {
      if (autoBowlTimerRef.current) {
        clearInterval(autoBowlTimerRef.current);
        autoBowlTimerRef.current = null;
      }
      return;
    }

    autoBowlTimerRef.current = setInterval(() => {
      simulateBallApi(match.matchId).catch((err) => {
        if (err.response?.status !== 409) {
          setAutoBowl(false);
          showToast(getErrorMessage(err, "Auto-bowl stopped."), "error");
        }
      });
    }, 3200);

    return () => {
      if (autoBowlTimerRef.current) {
        clearInterval(autoBowlTimerRef.current);
        autoBowlTimerRef.current = null;
      }
    };
  }, [autoBowl, isAdmin, match?.matchId, match?.status, showToast]);

  // Live computed data
  const inningsBalls = useMemo(() => {
    if (!match) return balls;
    return balls.filter((b) => (b.innings || 1) === (match.innings || 1));
  }, [balls, match]);

  const liveScore = useMemo(
    () =>
      inningsBalls.length > 0
        ? calculateScore(inningsBalls)
        : match?.score || {
            runs: match?.totalRuns ?? 0,
            wickets: match?.wickets ?? 0,
            overs: "0.0",
            legalBalls: 0,
            runRate: 0,
          },
    [inningsBalls, match]
  );

  const stats = useMemo(() => calculateMatchStats(inningsBalls), [inningsBalls]);
  const overs = useMemo(() => groupBallsByOver(balls), [balls]);
  const recentBalls = useMemo(() => balls.slice(-12), [balls]);
  const latestBallSeq = recentBalls.length
    ? recentBalls[recentBalls.length - 1].seq
    : -1;

  const aiSpotlight = useMemo(() => {
    const found = [...balls]
      .reverse()
      .find((b) => b.commentary && b.commentary !== "Ball delivered.");
    return found
      ? {
          seq: found.seq,
          over: found.over,
          ball: found.ball,
          text: found.commentary,
        }
      : null;
  }, [balls]);

  const currentOverBalls = useMemo(() => {
    if (!match) return [];
    const activeOver = overs.find(
      (o) => o.innings === (match.innings || 1) && o.over === (match.currentOver || 1)
    );
    return activeOver?.balls || [];
  }, [overs, match]);

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="skeleton mb-6 h-5 w-32 rounded-lg" />
        <div className="skeleton h-56 rounded-3xl" />
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="skeleton h-96 rounded-2xl lg:col-span-8" />
          <div className="skeleton h-96 rounded-2xl lg:col-span-4" />
        </div>
      </main>
    );
  }

  if (error || !match) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-800 bg-[#0d1526] p-8">
          <Activity size={36} className="mx-auto mb-3 text-rose-400" />
          <h2 className="font-display text-2xl font-bold text-white">
            {error || "Match not found"}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Double-check the match ID or return to the live match hub.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            <ArrowLeft size={16} />
            Back to Matches
          </Link>
        </div>
      </main>
    );
  }

  const isLive = match.status === "live";

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Meta Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0d1526] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
          >
            <ArrowLeft size={14} />
            All Matches
          </Link>
          <span className="rounded-lg bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-400 border border-slate-800">
            ID: {match.matchId}
          </span>
        </div>

        {/* Socket status */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              socketState === "live"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/35 bg-amber-500/10 text-amber-300"
            }`}
          >
            {socketState === "live" ? (
              <Wifi size={13} />
            ) : (
              <WifiOff size={13} />
            )}
            {socketState === "live"
              ? "Live Synced"
              : socketState === "reconnecting"
              ? "Reconnecting..."
              : "Connecting..."}
          </span>
        </div>
      </div>

      {/* Stadium Scoreboard */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-[#0e192f] via-[#0b1324] to-[#08131d] p-5 shadow-2xl sm:p-7">
        <div className="pointer-events-none absolute -top-20 right-0 h-64 w-64 rounded-full bg-emerald-500/12 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Teams & Big Score */}
          <div className="flex-1">
            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              {isLive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-0.5 text-[11px] font-bold tracking-wider text-rose-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                  </span>
                  LIVE
                </span>
              ) : (
                <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-0.5 text-[11px] font-bold tracking-wider text-slate-300">
                  COMPLETED
                </span>
              )}
              <span className="text-xs font-medium text-slate-400">
                Innings {match.innings || 1} · Match Centre
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-3.5">
                <TeamAvatar name={match.team1} size="lg" />
                <div>
                  <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
                    {match.team1}
                  </h1>
                  <p className="text-xs font-medium text-emerald-400">
                    {isLive ? "Batting" : "1st Innings"}
                  </p>
                </div>
              </div>

              <div className="flex items-baseline gap-3">
                <p className="font-score text-5xl font-bold tracking-tight text-white sm:text-6xl">
                  {liveScore.runs}
                  <span className="text-slate-500">/</span>
                  {liveScore.wickets}
                </p>
                <span className="font-mono text-base font-semibold text-slate-400 sm:text-lg">
                  ({liveScore.overs})
                </span>
              </div>

              <div className="hidden h-10 w-px bg-slate-800 sm:block" />

              <div className="flex items-center gap-3 opacity-85">
                <TeamAvatar name={match.team2} size="md" />
                <div>
                  <p className="font-display text-base font-bold text-slate-200">
                    {match.team2}
                  </p>
                  <p className="text-xs text-slate-400">
                    {isLive ? "Bowling" : "Completed"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-[340px]">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">Run Rate</p>
              <p className="mt-1 font-score text-2xl font-bold text-emerald-400">
                {Number(liveScore.runRate || 0).toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                4s / 6s
              </p>
              <p className="mt-1 font-score text-2xl font-bold text-sky-300">
                {stats.fours}
                <span className="mx-1 text-base text-slate-500">/</span>
                {stats.sixes}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">Extras</p>
              <p className="mt-1 font-score text-2xl font-bold text-amber-300">
                {stats.totalExtras}
              </p>
            </div>
          </div>
        </div>

        {/* Recent Deliveries Ribbon */}
        <div className="relative z-10 mt-6 flex flex-col gap-3 border-t border-slate-800/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="shrink-0 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Recent Balls
            </span>
            <div className="custom-scroll flex items-center gap-1.5 overflow-x-auto py-0.5">
              {recentBalls.length === 0 ? (
                <span className="text-xs text-slate-500">
                  Waiting for the first delivery...
                </span>
              ) : (
                  recentBalls.map((ball) => (
                    <BallBadge
                      key={ball.seq}
                      ball={ball}
                      size="sm"
                      animate={ball.seq === latestBallSeq}
                    />
                  ))
              )}
            </div>
          </div>

          {currentOverBalls.length > 0 && (
            <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-400">
              Over {match.currentOver}:{" "}
              <span className="text-emerald-300">
                {currentOverBalls.reduce((s, b) => s + Number(b.runs || 0), 0)}{" "}
                runs
              </span>
            </span>
          )}
        </div>
      </section>

      {/* Admin Live Broadcast Bar */}
      {isAdmin && isLive && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <ShieldCheck size={18} className="shrink-0 text-amber-400" />
            <span className="font-semibold text-amber-100">
              Admin Live Controls
            </span>
            <span className="hidden text-amber-200/70 sm:inline">
              Generate real-time balls across all connected spectators
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={simulating}
              onClick={handleSimulateBall}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60"
            >
              {simulating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Zap size={14} />
              )}
              Bowl Next Ball
            </button>

            <button
              type="button"
              onClick={() => setAutoBowl((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                autoBowl
                  ? "border-rose-400/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                  : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              }`}
            >
              {autoBowl ? (
                <>
                  <Square size={12} fill="currentColor" /> Stop Auto-Bowl
                </>
              ) : (
                <>
                  <Play size={12} fill="currentColor" /> Auto-Bowl (3s)
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Main Broadcast Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column: Commentary / Overs / Stats */}
        <div className="space-y-5 lg:col-span-8">
          {/* Sub-navigation tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-800/80 bg-[#0d1526]/80 p-1.5">
            {[
              { id: "commentary", label: "Live Commentary", icon: ListChecks },
              { id: "overs", label: "Over Breakdown", icon: BarChart3 },
              { id: "stats", label: "Scorecard & Stats", icon: Activity },
            ].map(({ id: tabId, label, icon: Icon }) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setMainTab(tabId)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  mainTab === tabId
                    ? "bg-emerald-500 text-slate-950 shadow"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-white"
                }`}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>

          {/* Live Commentary Tab */}
          {mainTab === "commentary" && (
            <div className="space-y-4">
              {/* AI Spotlight Card */}
              {aiSpotlight && (
                <div className="animate-fade-up relative overflow-hidden rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-emerald-500/12 via-teal-500/8 to-sky-500/10 p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                      <Sparkles size={13} />
                      Latest AI Commentary
                    </span>
                    <span className="rounded-md bg-slate-950/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300">
                      Over {aiSpotlight.over}.{aiSpotlight.ball}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed font-medium text-slate-100">
                    {aiSpotlight.text}
                  </p>
                </div>
              )}

              {/* Delivery List */}
              {balls.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0d1526]/60 px-6 py-14 text-center">
                  <Activity size={32} className="mx-auto mb-3 text-slate-600" />
                  <p className="font-semibold text-slate-200">
                    No deliveries bowled yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {isAdmin
                      ? "Use the Bowl Next Ball button above to start the action!"
                      : "Stay tuned — deliveries will stream here automatically."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {[...balls].reverse().map((ball) => {
                    const display = getBallDisplay(ball);
                    return (
                      <div
                        key={ball.seq}
                        className={`animate-fade-up flex items-start gap-3.5 rounded-2xl border p-4 transition ${
                          ball.wicket
                            ? "border-rose-500/35 bg-rose-500/[0.06]"
                            : ball.batsmanRuns === 6
                            ? "border-emerald-500/30 bg-emerald-500/[0.05]"
                            : ball.batsmanRuns === 4
                            ? "border-sky-500/25 bg-sky-500/[0.04]"
                            : "border-slate-800/80 bg-[#0d1526]/80 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex flex-col items-center gap-1 pt-0.5">
                          <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                            {ball.over}.{ball.ball}
                          </span>
                          <BallBadge ball={ball} size="md" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-bold text-white">
                              {ball.wicket
                                ? "WICKET!"
                                : ball.runs === 0
                                ? "Dot ball"
                                : `${ball.runs} run${ball.runs === 1 ? "" : "s"}`}
                            </span>
                            {display.extraTag && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                {display.extraTag}
                              </span>
                            )}
                            {ball.createdAt && (
                              <span className="ml-auto text-[11px] text-slate-500">
                                {formatTime(ball.createdAt)}
                              </span>
                            )}
                          </div>

                          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                            {ball.commentary && ball.commentary !== "Ball delivered."
                              ? ball.commentary
                              : ball.wicket
                              ? "Big breakthrough for the bowling side!"
                              : ball.batsmanRuns === 6
                              ? "Launched cleanly over the boundary rope for six!"
                              : ball.batsmanRuns === 4
                              ? "Crisply struck to the fence for four runs."
                              : "Delivered cleanly."}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Over Breakdown Tab */}
          {mainTab === "overs" && (
            <div className="space-y-5">
              <OverChart overs={overs} />

              {overs.length > 0 && (
                <div className="space-y-3">
                  {[...overs].reverse().map((ov) => (
                    <div
                      key={ov.key}
                      className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-display text-base font-bold text-white">
                            Over {ov.over}
                          </span>
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300">
                            Bucket: {ov.bucket}
                          </span>
                          {!ov.complete && (
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                              In progress
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 font-mono text-xs font-bold">
                          <span className="text-emerald-300">
                            {ov.runs} run{ov.runs === 1 ? "" : "s"}
                          </span>
                          {ov.wickets > 0 && (
                            <span className="text-rose-400">
                              {ov.wickets} wkt{ov.wickets === 1 ? "" : "s"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {ov.balls.map((ball) => (
                          <BallBadge key={ball.seq} ball={ball} size="sm" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Stats Tab */}
          {mainTab === "stats" && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Total Runs", value: liveScore.runs, tone: "text-white" },
                  { label: "Wickets", value: liveScore.wickets, tone: "text-rose-400" },
                  { label: "Legal Balls", value: liveScore.legalBalls, tone: "text-sky-300" },
                  { label: "Run Rate", value: Number(liveScore.runRate || 0).toFixed(2), tone: "text-emerald-400" },
                  { label: "Fours (4s)", value: stats.fours, tone: "text-sky-300" },
                  { label: "Sixes (6s)", value: stats.sixes, tone: "text-emerald-300" },
                  { label: "Boundary %", value: `${stats.boundaryPct}%`, tone: "text-amber-300" },
                  { label: "Dot Ball %", value: `${stats.dotPct}%`, tone: "text-slate-200" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 p-4"
                  >
                    <p className="text-[11px] font-medium text-slate-400">
                      {item.label}
                    </p>
                    <p className={`mt-1.5 font-score text-2xl font-bold ${item.tone}`}>
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 p-5">
                <h3 className="font-display text-base font-bold text-white">
                  Extras Breakdown
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Total extras conceded: {stats.totalExtras}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Wides", value: stats.wides },
                    { label: "No Balls", value: stats.noBalls },
                    { label: "Byes", value: stats.byes },
                    { label: "Leg Byes", value: stats.legByes },
                  ].map((ex) => (
                    <div
                      key={ex.label}
                      className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5"
                    >
                      <p className="text-[11px] text-slate-400">{ex.label}</p>
                      <p className="mt-1 font-score text-xl font-bold text-amber-300">
                        {ex.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Interactive Rail */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 space-y-4">
            {/* Rail Tabs */}
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-slate-800/80 bg-[#0d1526]/90 p-1">
              {[
                { id: "predict", label: "Predict", icon: Sparkles },
                { id: "chat", label: "Chat", icon: MessageSquare },
                { id: "ask", label: "Ask AI", icon: Bot },
                { id: "board", label: "Board", icon: Trophy },
              ].map(({ id: tabId, label, icon: Icon }) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setSideTab(tabId)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
                    sideTab === tabId
                      ? "bg-emerald-500 text-slate-950 shadow"
                      : "text-slate-400 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>

            {sideTab === "predict" && (
              <PredictionPanel
                match={match}
                balls={balls}
                leaderboard={leaderboard}
                onMatchRefresh={refreshMatchMeta}
              />
            )}

            {sideTab === "chat" && (
              <ChatPanel matchId={match.matchId} incomingChat={incomingChat} />
            )}

            {sideTab === "ask" && (
              <AskMatchPanel matchId={match.matchId} match={match} />
            )}

            {sideTab === "board" && (
              <div className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                    <Trophy size={15} className="text-amber-400" />
                    Match Leaderboard
                  </h3>
                  <Link
                    to="/leaderboard"
                    className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    Full View
                  </Link>
                </div>
                <LeaderboardTable
                  leaderboard={leaderboard}
                  currentUserId={user?.id}
                  compact
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
