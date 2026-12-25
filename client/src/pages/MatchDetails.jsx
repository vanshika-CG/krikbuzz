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
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  Flag,
} from "lucide-react";
import {
  getMatchesApi,
  getBallsApi,
  getLeaderboardApi,
  simulateBallApi,
  startSimulatorApi,
  stopSimulatorApi,
  getPushPublicKeyApi,
  subscribePushApi,
  unsubscribePushApi,
  getErrorMessage,
} from "../services/api";
import { createMatchSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  calculateScore,
  calculateMatchStats,
  calculateScorecards,
  getBallDisplay,
  groupBallsByOver,
  formatTime,
  playMatchSound,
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
  const [socketState, setSocketState] = useState("connecting");
  const [incomingChat, setIncomingChat] = useState(null);
  const [scoredSignal, setScoredSignal] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(
    () =>
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted" &&
      localStorage.getItem("krikbuzz_wicket_alerts") === "1"
  );
  const [isOfflineSnapshot, setIsOfflineSnapshot] = useState(false);

  // Tabs
  const [mainTab, setMainTab] = useState("commentary"); // commentary | overs | stats
  const [sideTab, setSideTab] = useState("predict"); // predict | chat | ask | board

  // Admin simulator controls
  const [simulating, setSimulating] = useState(false);
  const [togglingSim, setTogglingSim] = useState(false);

  const lastSeqRef = useRef(0);
  const replayingRef = useRef(true);
  const soundEnabledRef = useRef(false);
  const alertsEnabledRef = useRef(alertsEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    alertsEnabledRef.current = alertsEnabled;
  }, [alertsEnabled]);

  const urlBase64ToUint8Array = (base64String) => {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i += 1) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  const handleToggleWicketAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Browser notifications are not supported on this device.", "info");
      return;
    }

    if (alertsEnabled) {
      setAlertsEnabled(false);
      localStorage.setItem("krikbuzz_wicket_alerts", "0");
      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          const sub = await reg?.pushManager?.getSubscription();
          if (sub) {
            await unsubscribePushApi(sub.endpoint).catch(() => {});
            await sub.unsubscribe().catch(() => {});
          }
        }
      } catch {
        // ignore unsubscribe error
      }
      showToast("Wicket push alerts muted.", "info");
      return;
    }

    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    if (permission !== "granted") {
      showToast("Notification permission was denied by the browser.", "info");
      return;
    }

    setAlertsEnabled(true);
    localStorage.setItem("krikbuzz_wicket_alerts", "1");

    // Upgrade to true background Web Push if server has VAPID keys and SW is supported
    try {
      if ("serviceWorker" in navigator && "PushManager" in window && match?.matchId) {
        const { data } = await getPushPublicKeyApi();
        if (data?.enabled && data?.publicKey) {
          const reg =
            (await navigator.serviceWorker.getRegistration()) ||
            (await navigator.serviceWorker.register("/sw.js"));
          await navigator.serviceWorker.ready;
          const existing = await reg.pushManager.getSubscription();
          const sub =
            existing ||
            (await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(data.publicKey),
            }));
          const json = sub.toJSON();
          await subscribePushApi({
            matchId: match.matchId,
            endpoint: json.endpoint,
            keys: json.keys,
          });
          showToast(
            "Background wicket push alerts enabled (even when closed)!",
            "success"
          );
          return;
        }
      }
    } catch {
      // Fall back gracefully to in-browser Notification API
    }

    showToast("Wicket alerts enabled!", "success");
  };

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
    lastSeqRef.current = 0;
    replayingRef.current = true;

    const load = async () => {
      try {
        setLoading(true);
        setError("");
        setBalls([]);
        setIncomingChat(null);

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

        lastSeqRef.current = prevBalls.length
          ? Math.max(...prevBalls.map((b) => Number(b.seq) || 0))
          : 0;

        setMatch(found);
        setBalls(prevBalls);
        setIsOfflineSnapshot(false);
        setLeaderboard(
          Array.isArray(lbRes.data?.leaderboard) ? lbRes.data.leaderboard : []
        );
      } catch (err) {
        if (!active) return;
        // Offline PWA fallback: load last cached scorecard from localStorage
        try {
          const cachedRaw = localStorage.getItem(`krikbuzz_cache_${id}`);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached?.match) {
              setMatch(cached.match);
              setBalls(Array.isArray(cached.balls) ? cached.balls : []);
              setIsOfflineSnapshot(true);
              setError("");
              return;
            }
          }
        } catch {
          // ignore corrupted cache
        }
        setError(getErrorMessage(err, "Unable to load match details."));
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

    socket.on("connect", () => setSocketState("live"));
    socket.on("disconnect", () => setSocketState("reconnecting"));
    socket.on("connect_error", () => setSocketState("reconnecting"));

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
          if (soundEnabledRef.current) playMatchSound("wicket");
          showToast(
            `WICKET! ${data.batter ? `${data.batter} out` : ""} (${data.dismissalType || "out"})`,
            "wicket",
            4500
          );
          if (
            alertsEnabledRef.current &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification(`WICKET! ${match?.team1 || ""} vs ${match?.team2 || ""}`.trim(), {
                body: `${data.batter || "Batter"} out (${data.dismissalType || "out"}) — Over ${data.over}.${data.ball}`,
                icon: "/favicon.svg",
                tag: `wicket-${matchKey}-${data.seq}`,
              });
            } catch {
              // ignore notification error
            }
          }
        } else if (data.batsmanRuns === 6) {
          if (soundEnabledRef.current) playMatchSound("six");
          showToast(`MASSIVE SIX! Over ${data.over}.${data.ball}`, "success", 3200);
        }
      }
    });

    socket.on("commentary", (data) => {
      const text = data.commentary || data.text || data.message;
      if (!text) return;

      setBalls((prev) => {
        const idx = prev.findIndex((b) => Number(b.seq) === Number(data.seq));
        if (idx === -1) return prev;
        const next = [...prev];
        next[idx] = { ...prev[idx], commentary: text };
        return next;
      });
    });

    socket.on("match-updated", (data) => {
      if (!data) return;
      const { type: _t, reset, ...patch } = data;
      if (reset) {
        setBalls([]);
        setScoredSignal((n) => n + 1);
        refreshLeaderboard(matchKey);
      }
      setMatch((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ...patch,
          ...(reset ? { inningsSummaries: [] } : {}),
        };
      });
    });

    socket.on("innings-summary", (data) => {
      const incoming = data?.summary;
      if (!incoming?.innings) return;
      setMatch((prev) => {
        if (!prev) return prev;
        const existing = Array.isArray(prev.inningsSummaries)
          ? prev.inningsSummaries.filter((s) => s.innings !== incoming.innings)
          : [];
        const updated = [...existing, incoming].sort(
          (a, b) => a.innings - b.innings
        );
        return { ...prev, inningsSummaries: updated };
      });
      if (!replayingRef.current) {
        showToast(
          `Innings ${incoming.innings} AI summary & highlights ready!`,
          "info",
          4000
        );
      }
    });

    socket.on("over-scored", (data) => {
      refreshLeaderboard(matchKey);
      setScoredSignal((n) => n + 1);
      if (!replayingRef.current && data?.over) {
        showToast(
          `Over ${data.over} scored (${data.totalRuns} runs · bucket ${data.actualBucket})`,
          "info",
          3200
        );
      }
    });

    socket.on("chat", (data) => {
      if (data?._id) setIncomingChat({ ...data });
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
  }, [match?.matchId, match?.team1, match?.team2, refreshLeaderboard, showToast]);

  // Persist latest match scorecard locally for offline PWA viewing
  useEffect(() => {
    if (!match?.matchId || isOfflineSnapshot) return;
    try {
      localStorage.setItem(
        `krikbuzz_cache_${match.matchId}`,
        JSON.stringify({
          match,
          balls: balls.slice(-240),
          savedAt: Date.now(),
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [match, balls, isOfflineSnapshot]);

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
        showToast("Another ball is currently generating — try again.", "info");
      } else {
        showToast(getErrorMessage(err, "Unable to bowl next ball."), "error");
      }
    } finally {
      setSimulating(false);
    }
  }, [matchKeyForSim, simulating, showToast]);

  // Admin: server-side auto-simulator start/stop
  const handleToggleServerSimulator = async () => {
    if (!match?.matchId || togglingSim) return;
    try {
      setTogglingSim(true);
      if (match.simulatorRunning) {
        await stopSimulatorApi(match.matchId);
        setMatch((prev) => (prev ? { ...prev, simulatorRunning: false } : prev));
        showToast("Server auto-simulator stopped.", "info");
      } else {
        await startSimulatorApi(match.matchId, 2500);
        setMatch((prev) => (prev ? { ...prev, simulatorRunning: true } : prev));
        showToast(
          "Server auto-simulator running! It stays live even if you close this tab.",
          "success"
        );
      }
    } catch (err) {
      showToast(
        getErrorMessage(err, "Unable to toggle server simulator."),
        "error"
      );
    } finally {
      setTogglingSim(false);
    }
  };

  // Live computed data
  const activeInnings = match?.innings || 1;
  const isSecondInnings = activeInnings === 2;
  const maxOvers = Math.max(1, match?.maxOvers || 20);

  const innings1Balls = useMemo(
    () => balls.filter((b) => (b.innings || 1) === 1),
    [balls]
  );
  const innings2Balls = useMemo(
    () => balls.filter((b) => (b.innings || 1) === 2),
    [balls]
  );
  const activeBalls = isSecondInnings ? innings2Balls : innings1Balls;

  const inn1Score = useMemo(() => calculateScore(innings1Balls), [innings1Balls]);
  const inn2Score = useMemo(() => calculateScore(innings2Balls), [innings2Balls]);
  const liveScore = isSecondInnings ? inn2Score : inn1Score;

  const battingTeam = isSecondInnings ? match?.team2 : match?.team1;
  const bowlingTeam = isSecondInnings ? match?.team1 : match?.team2;

  const chaseInfo = useMemo(() => {
    if (!isSecondInnings || typeof match?.target !== "number") return null;
    const requiredRuns = Math.max(0, match.target - liveScore.runs);
    const ballsRemaining = Math.max(0, maxOvers * 6 - liveScore.legalBalls);
    const requiredRunRate =
      ballsRemaining > 0
        ? Number((requiredRuns / (ballsRemaining / 6)).toFixed(2))
        : 0;
    return {
      target: match.target,
      requiredRuns,
      ballsRemaining,
      requiredRunRate,
    };
  }, [isSecondInnings, match?.target, liveScore.runs, liveScore.legalBalls, maxOvers]);

  const stats = useMemo(() => calculateMatchStats(activeBalls), [activeBalls]);
  const scorecards = useMemo(() => calculateScorecards(activeBalls), [activeBalls]);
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
          batter: found.batter,
          bowler: found.bowler,
          text: found.commentary,
        }
      : null;
  }, [balls]);

  const currentOverBalls = useMemo(() => {
    if (!match) return [];
    const activeOver = overs.find(
      (o) =>
        o.innings === activeInnings && o.over === (match.currentOver || 1)
    );
    return activeOver?.balls || [];
  }, [overs, match, activeInnings]);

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
          <span className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-400">
            #{match.matchId} · {maxOvers} overs
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleWicketAlerts}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              alertsEnabled
                ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
            }`}
            aria-label={
              alertsEnabled ? "Disable wicket alerts" : "Enable wicket alerts"
            }
            title="Toggle browser notifications for live wickets"
          >
            {alertsEnabled ? <Bell size={13} /> : <BellOff size={13} />}
            <span className="hidden sm:inline">
              {alertsEnabled ? "Alerts On" : "Alerts Off"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              soundEnabled
                ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
            }`}
            title="Toggle sound effects for live wickets & sixes"
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span className="hidden sm:inline">
              {soundEnabled ? "SFX On" : "SFX Off"}
            </span>
          </button>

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
            {isOfflineSnapshot
              ? "Offline Scorecard"
              : socketState === "live"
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
          {/* Active Batting Team & Big Score */}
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
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-3 py-0.5 text-[11px] font-bold tracking-wider text-slate-300">
                  <Flag size={11} />
                  COMPLETED
                </span>
              )}
              <span className="text-xs font-medium text-slate-400">
                Innings {activeInnings} of 2 · {match.team1} vs {match.team2}
              </span>
              {match.simulatorRunning && (
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
                  Auto-Sim Active
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-3.5">
                <TeamAvatar name={battingTeam} size="lg" />
                <div>
                  <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
                    {battingTeam}
                  </h1>
                  <p className="text-xs font-medium text-emerald-400">
                    {isLive ? "Batting" : "Final Innings"}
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
                  ({liveScore.overs}/{maxOvers})
                </span>
              </div>

              <div className="hidden h-10 w-px bg-slate-800 sm:block" />

              <div className="flex items-center gap-3 opacity-85">
                <TeamAvatar name={bowlingTeam} size="md" />
                <div>
                  <p className="font-display text-base font-bold text-slate-200">
                    {bowlingTeam}
                  </p>
                  <p className="font-mono text-xs text-slate-400">
                    {isSecondInnings
                      ? `${inn1Score.runs}/${inn1Score.wickets} (${inn1Score.overs})`
                      : isLive
                      ? "Bowling"
                      : "Yet to bat"}
                  </p>
                </div>
              </div>
            </div>

            {/* Result or Chase Status Strip */}
            {match.result ? (
              <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-sm font-bold text-amber-200">
                <Trophy size={16} className="text-amber-300" />
                {match.result}
              </div>
            ) : (
              chaseInfo && (
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-100">
                  <span>
                    Target: <strong className="font-mono text-white">{chaseInfo.target}</strong>
                  </span>
                  <span>
                    Need{" "}
                    <strong className="font-mono text-emerald-300">
                      {chaseInfo.requiredRuns}
                    </strong>{" "}
                    from{" "}
                    <strong className="font-mono text-white">
                      {chaseInfo.ballsRemaining}
                    </strong>{" "}
                    balls
                  </span>
                  <span>
                    RRR:{" "}
                    <strong className="font-mono text-amber-300">
                      {chaseInfo.requiredRunRate.toFixed(2)}
                    </strong>
                  </span>
                </div>
              )
            )}
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-[330px]">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">CRR</p>
              <p className="mt-1 font-score text-2xl font-bold text-emerald-400">
                {Number(liveScore.runRate || 0).toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">4s / 6s</p>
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

        {/* Active Batter & Bowler Strip */}
        {(match.striker || match.nonStriker || match.bowler) && (
          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-slate-800/80 bg-slate-950/45 px-4 py-2.5 text-xs">
            {match.striker && (
              <span className="text-slate-300">
                <span className="text-slate-500">Striker:</span>{" "}
                <strong className="font-semibold text-emerald-300">
                  {match.striker}*
                </strong>
              </span>
            )}
            {match.nonStriker && (
              <span className="text-slate-300">
                <span className="text-slate-500">Non-striker:</span>{" "}
                <strong className="font-semibold text-white">
                  {match.nonStriker}
                </strong>
              </span>
            )}
            {match.bowler && (
              <span className="text-slate-300 sm:ml-auto">
                <span className="text-slate-500">Bowler:</span>{" "}
                <strong className="font-semibold text-sky-300">
                  {match.bowler}
                </strong>
              </span>
            )}
          </div>
        )}

        {/* Recent Deliveries Ribbon */}
        <div className="relative z-10 mt-5 flex flex-col gap-3 border-t border-slate-800/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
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

      {/* Admin Live Broadcast Bar (Server-side Simulator!) */}
      {isAdmin && isLive && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <ShieldCheck size={18} className="shrink-0 text-amber-400" />
            <span className="font-semibold text-amber-100">
              Admin Live Controls
            </span>
            <span className="hidden text-amber-200/70 sm:inline">
              Server-side auto-simulator keeps bowling even if you close this tab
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
              disabled={togglingSim}
              onClick={handleToggleServerSimulator}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                match.simulatorRunning
                  ? "border-rose-400/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                  : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              }`}
            >
              {togglingSim ? (
                <Loader2 size={13} className="animate-spin" />
              ) : match.simulatorRunning ? (
                <>
                  <Square size={12} fill="currentColor" /> Stop Server Auto
                </>
              ) : (
                <>
                  <Play size={12} fill="currentColor" /> Start Server Auto
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Main Broadcast Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-5 lg:col-span-8">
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

          {/* Commentary Tab */}
          {mainTab === "commentary" && (
            <div className="space-y-4">
              {Array.isArray(match?.inningsSummaries) &&
                match.inningsSummaries.length > 0 && (
                  <div className="space-y-3">
                    {[...match.inningsSummaries]
                      .sort((a, b) => b.innings - a.innings)
                      .map((item) => (
                        <div
                          key={item.innings}
                          className="animate-fade-up rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-slate-900/70 to-emerald-500/10 p-5"
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                              <Trophy size={13} />
                              Innings {item.innings} AI Summary · {item.team}
                            </span>
                            <span className="rounded-md bg-slate-950/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                              {item.scoreText}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-100">
                            {item.summary}
                          </p>
                          {Array.isArray(item.highlights) &&
                            item.highlights.length > 0 && (
                              <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                                {item.highlights.map((hl, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-start gap-2"
                                  >
                                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                                    <span>{hl}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                        </div>
                      ))}
                  </div>
                )}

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

              {balls.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0d1526]/60 px-6 py-14 text-center">
                  <Activity size={32} className="mx-auto mb-3 text-slate-600" />
                  <p className="font-semibold text-slate-200">
                    No deliveries bowled yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {isAdmin
                      ? "Use Bowl Next Ball or Start Server Auto above to begin."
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
                            {ball.wicket && ball.dismissalType && (
                              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300 uppercase">
                                {ball.dismissalType}
                              </span>
                            )}
                            {display.extraTag && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                {display.extraTag}
                              </span>
                            )}
                            <span className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                              Inn {ball.innings || 1}
                            </span>
                            {ball.createdAt && (
                              <span className="ml-auto text-[11px] text-slate-500">
                                {formatTime(ball.createdAt)}
                              </span>
                            )}
                          </div>

                          {(ball.bowler || ball.batter) && (
                            <p className="mt-1 text-[11px] font-medium text-slate-400">
                              {ball.bowler || "Bowler"} to{" "}
                              <span className="text-slate-200">
                                {ball.batter || "Batter"}
                              </span>
                            </p>
                          )}

                          <p className="mt-1 text-sm leading-relaxed text-slate-300">
                            {ball.commentary &&
                            ball.commentary !== "Ball delivered."
                              ? ball.commentary
                              : ball.wicket
                              ? `Big breakthrough! ${ball.batter || "Batter"} dismissed (${ball.dismissalType || "out"}).`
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
                            Inn {ov.innings} · Over {ov.over}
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

          {/* Scorecard & Stats Tab */}
          {mainTab === "stats" && (
            <div className="space-y-5">
              {/* Batting Scorecard */}
              {scorecards.batters.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0d1526]/85">
                  <div className="border-b border-slate-800/80 px-5 py-3.5">
                    <h3 className="font-display text-base font-bold text-white">
                      {battingTeam} Batting
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] text-left text-xs sm:text-sm">
                      <thead className="bg-slate-950/40 text-[11px] uppercase text-slate-400">
                        <tr>
                          <th className="px-5 py-2.5">Batter</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5 text-right">R</th>
                          <th className="px-3 py-2.5 text-right">B</th>
                          <th className="px-3 py-2.5 text-right">4s</th>
                          <th className="px-3 py-2.5 text-right">6s</th>
                          <th className="px-5 py-2.5 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {scorecards.batters.map((b) => (
                          <tr key={b.name} className="hover:bg-slate-800/30">
                            <td className="px-5 py-2.5 font-semibold text-white">
                              {b.name}
                              {b.name === match.striker && isLive && (
                                <span className="ml-1 text-emerald-400">*</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-xs text-slate-400">
                              {b.dismissal}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-white tabular-nums">
                              {b.runs}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                              {b.balls}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-sky-300 tabular-nums">
                              {b.fours}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-emerald-300 tabular-nums">
                              {b.sixes}
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                              {b.strikeRate}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Bowling Scorecard */}
              {scorecards.bowlers.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0d1526]/85">
                  <div className="border-b border-slate-800/80 px-5 py-3.5">
                    <h3 className="font-display text-base font-bold text-white">
                      {bowlingTeam} Bowling
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[440px] text-left text-xs sm:text-sm">
                      <thead className="bg-slate-950/40 text-[11px] uppercase text-slate-400">
                        <tr>
                          <th className="px-5 py-2.5">Bowler</th>
                          <th className="px-3 py-2.5 text-right">O</th>
                          <th className="px-3 py-2.5 text-right">R</th>
                          <th className="px-3 py-2.5 text-right">W</th>
                          <th className="px-3 py-2.5 text-right">Wd/Nb</th>
                          <th className="px-5 py-2.5 text-right">Econ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {scorecards.bowlers.map((bw) => (
                          <tr key={bw.name} className="hover:bg-slate-800/30">
                            <td className="px-5 py-2.5 font-semibold text-white">
                              {bw.name}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                              {bw.overs}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                              {bw.runs}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-rose-400 tabular-nums">
                              {bw.wickets}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-amber-300 tabular-nums">
                              {bw.wides}/{bw.noBalls}
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono text-emerald-300 tabular-nums">
                              {bw.economy.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Totals & Extras */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Total Runs", value: liveScore.runs, tone: "text-white" },
                  { label: "Wickets", value: liveScore.wickets, tone: "text-rose-400" },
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
                  Extras Breakdown ({stats.totalExtras})
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                scoredSignal={scoredSignal}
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
