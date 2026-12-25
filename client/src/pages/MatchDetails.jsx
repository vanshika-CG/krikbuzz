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
  Radio,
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
import matchBanner from "../assets/match-banner.jpg";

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

  // Tabs (desktop split + unified mobile tab bar)
  const [mainTab, setMainTab] = useState("commentary"); // commentary | overs | stats
  const [sideTab, setSideTab] = useState("predict"); // predict | chat | ask | board
  const [mobileView, setMobileView] = useState("live"); // live | predict | chat | ask | stats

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

  const targetRuns = match?.target;
  const chaseInfo = useMemo(() => {
    if (!isSecondInnings || typeof targetRuns !== "number") return null;
    const requiredRuns = Math.max(0, targetRuns - liveScore.runs);
    const ballsRemaining = Math.max(0, maxOvers * 6 - liveScore.legalBalls);
    const requiredRunRate =
      ballsRemaining > 0
        ? Number((requiredRuns / (ballsRemaining / 6)).toFixed(2))
        : 0;
    const progressPct =
      targetRuns > 0
        ? Math.min(100, Math.round((liveScore.runs / targetRuns) * 100))
        : 0;
    return {
      target: targetRuns,
      requiredRuns,
      ballsRemaining,
      requiredRunRate,
      progressPct,
    };
  }, [isSecondInnings, targetRuns, liveScore.runs, liveScore.legalBalls, maxOvers]);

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
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="skeleton mb-4 h-9 w-40 rounded-full" />
        <div className="skeleton h-72 rounded-3xl" />
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="skeleton h-96 rounded-3xl lg:col-span-8" />
          <div className="skeleton h-96 rounded-3xl lg:col-span-4" />
        </div>
      </main>
    );
  }

  if (error || !match) {
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="stadium-card rounded-3xl p-8">
          <Activity size={36} className="mx-auto mb-3 text-rose-400" />
          <h2 className="font-display text-3xl font-extrabold text-white uppercase">
            {error || "Match Not Found"}
          </h2>
          <p className="mt-2 text-sm text-[#98b4a8]">
            Double-check the match ID or return to the stadium home.
          </p>
          <Link
            to="/"
            className="gold-pill mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 text-sm font-bold"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const isLive = match.status === "live";
  const isScheduled = match.status === "scheduled";
  const isCancelled = match.status === "cancelled";

  return (
    <main className="mx-auto max-w-7xl px-3.5 py-3 sm:px-6 sm:py-6">
      {/* Top Action Bar */}
      <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#72b296]/25 bg-[#0c261e] px-3 text-xs font-semibold text-[#e4efe9] transition hover:border-[#f2c96b]"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Matches</span>
          </Link>
          <span className="truncate rounded-full bg-[#0c261e] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#98b4a8] ring-1 ring-[#72b296]/20 sm:text-[11px]">
            #{match.matchId} · T{maxOvers}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleToggleWicketAlerts}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
              alertsEnabled
                ? "border-[#f2c96b]/60 bg-[#f2c96b]/20 text-[#f5d88f]"
                : "border-[#72b296]/25 bg-[#0c261e] text-[#b7cec4] hover:text-white"
            }`}
            aria-label={
              alertsEnabled ? "Disable wicket alerts" : "Enable wicket alerts"
            }
            title="Toggle wicket push alerts"
          >
            {alertsEnabled ? <Bell size={14} /> : <BellOff size={14} />}
            <span className="hidden sm:inline">
              {alertsEnabled ? "Alerts On" : "Alerts"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
              soundEnabled
                ? "border-[#f2c96b]/60 bg-[#f2c96b]/20 text-[#f5d88f]"
                : "border-[#72b296]/25 bg-[#0c261e] text-[#b7cec4] hover:text-white"
            }`}
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            title="Toggle sound effects"
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span className="hidden sm:inline">SFX</span>
          </button>

          <span
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold sm:px-3 ${
              socketState === "live" && !isOfflineSnapshot
                ? "border-[#f2c96b]/45 bg-[#103428] text-[#f2c96b]"
                : "border-amber-400/35 bg-amber-500/15 text-amber-200"
            }`}
          >
            {socketState === "live" && !isOfflineSnapshot ? (
              <Wifi size={13} />
            ) : (
              <WifiOff size={13} />
            )}
            <span className="hidden sm:inline">
              {isOfflineSnapshot
                ? "Offline"
                : socketState === "live"
                ? "Synced"
                : socketState === "reconnecting"
                ? "Syncing"
                : "Connecting"}
            </span>
          </span>
        </div>
      </div>

      {/* Reference-Inspired Stadium Action Scoreboard Card */}
      <section className="stadium-card overflow-hidden rounded-[28px]">
        {/* Top Action Banner with Overlaid Score & Team Crests (Matches Reference Screen 2) */}
        <div className="relative min-h-[210px] w-full overflow-hidden sm:min-h-[250px]">
          <img
            src={matchBanner}
            alt="Live cricket match action under stadium lights"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a221b] via-[#0a221b]/45 to-[#061a14]/55" />

          {/* Top pill row inside banner */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6 sm:pt-5">
            {isLive ? (
              <span className="gold-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold tracking-wide uppercase">
                <Radio size={13} />
                Live — Over {liveScore.overs}
              </span>
            ) : isScheduled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/25 px-3 py-1 text-xs font-bold tracking-wider text-sky-100 uppercase backdrop-blur-sm">
                Scheduled
              </span>
            ) : isCancelled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/25 px-3 py-1 text-xs font-bold tracking-wider text-rose-100 uppercase backdrop-blur-sm">
                Cancelled
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wider text-white uppercase backdrop-blur-sm">
                <Flag size={12} />
                Completed
              </span>
            )}

            <span className="rounded-full bg-[#061a14]/70 px-3 py-1 text-[11px] font-semibold text-[#e4efe9] backdrop-blur-sm">
              Inn {activeInnings} of 2 · {match.simulatorRunning ? "Auto-Sim" : `${maxOvers} Overs`}
            </span>
          </div>

          {/* Centered Team Crests + Giant Score */}
          <div className="relative z-10 mt-8 flex items-end justify-between gap-2 px-4 pb-5 sm:mt-12 sm:justify-center sm:gap-12 sm:px-6 sm:pb-6">
            <div className="flex min-w-0 flex-1 flex-col items-center text-center sm:flex-none sm:w-40">
              <TeamAvatar name={battingTeam} size="lg" />
              <h1 className="mt-2 w-full truncate font-display text-lg font-extrabold text-white uppercase drop-shadow sm:text-2xl">
                {battingTeam}
              </h1>
              <span className="text-[10px] font-bold tracking-wider text-[#f2c96b] uppercase">
                {isLive ? "Batting" : "Final"}
              </span>
            </div>

            <div className="shrink-0 text-center">
              <p className="font-score text-5xl leading-none font-extrabold text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)] sm:text-7xl">
                {liveScore.runs}
                <span className="text-[#f2c96b]">/</span>
                {liveScore.wickets}
              </p>
              <p className="mt-1 font-mono text-xs font-bold text-[#e4efe9] tabular-nums sm:text-sm">
                ({liveScore.overs}/{maxOvers} ov)
              </p>
            </div>

            <div className="flex min-w-0 flex-1 flex-col items-center text-center sm:flex-none sm:w-40">
              <TeamAvatar name={bowlingTeam} size="lg" />
              <p className="mt-2 w-full truncate font-display text-lg font-extrabold text-white uppercase drop-shadow sm:text-2xl">
                {bowlingTeam}
              </p>
              <span className="font-mono text-[10px] font-semibold text-[#cfe0d9]">
                {isSecondInnings
                  ? `${inn1Score.runs}/${inn1Score.wickets} (${inn1Score.overs})`
                  : isLive
                  ? "Bowling"
                  : "Yet to bat"}
              </span>
            </div>
          </div>
        </div>

        {/* Lower Scoreboard Body */}
        <div className="space-y-3.5 bg-[#0a221b] px-4 py-4 sm:px-6 sm:py-5">
          {/* 3-Column Divider Metrics (Exact Reference Style) */}
          <div className="grid grid-cols-3 divide-x divide-[#72b296]/20 rounded-2xl bg-[#061a14]/65 py-3 text-center">
            <div>
              <p className="text-[11px] font-medium text-[#98b4a8]">Run Rate</p>
              <p className="mt-0.5 font-score text-2xl font-extrabold text-[#f2c96b] tabular-nums sm:text-3xl">
                {Number(liveScore.runRate || 0).toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#98b4a8]">4s / 6s</p>
              <p className="mt-0.5 font-score text-2xl font-extrabold text-white tabular-nums sm:text-3xl">
                {stats.fours}
                <span className="mx-1 text-base text-[#7fa093]">/</span>
                {stats.sixes}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#98b4a8]">Extras</p>
              <p className="mt-0.5 font-score text-2xl font-extrabold text-white tabular-nums sm:text-3xl">
                {stats.totalExtras}
              </p>
            </div>
          </div>

          {/* Result, Scheduled Info, or Chase Progress Bar */}
          {match.result ? (
            <div
              className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold ${
                isCancelled
                  ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                  : "border-[#f2c96b]/45 bg-[#f2c96b]/15 text-[#f5d88f]"
              }`}
            >
              <Trophy size={16} className={isCancelled ? "text-rose-300" : "text-[#f2c96b]"} />
              {match.result}
            </div>
          ) : isScheduled ? (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-sky-400/35 bg-sky-500/15 px-4 py-2.5 text-xs font-semibold text-sky-100 sm:text-sm">
              Scheduled for{" "}
              <strong className="text-white">
                {match.scheduledAt
                  ? new Date(match.scheduledAt).toLocaleString()
                  : "upcoming"}
              </strong>
              {match.venue ? ` · ${match.venue}` : ""}
            </div>
          ) : (
            chaseInfo && (
              <div className="rounded-2xl border border-[#72b296]/20 bg-[#061a14]/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#e4efe9]">
                  <span>
                    Need{" "}
                    <strong className="font-mono text-[#f2c96b]">
                      {chaseInfo.requiredRuns}
                    </strong>{" "}
                    in{" "}
                    <strong className="font-mono text-white">
                      {chaseInfo.ballsRemaining}
                    </strong>{" "}
                    balls
                  </span>
                  <span className="font-mono text-[11px] text-[#f2c96b]">
                    RRR {chaseInfo.requiredRunRate.toFixed(2)} · Target {chaseInfo.target}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#f2c96b] to-emerald-400 transition-all duration-300"
                    style={{ width: `${chaseInfo.progressPct}%` }}
                  />
                </div>
              </div>
            )
          )}

          {/* Crease Strip */}
          {(match.striker || match.nonStriker || match.bowler) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[#061a14]/55 px-3.5 py-2 text-[11px] sm:text-xs">
              {match.striker && (
                <span className="font-semibold text-[#f2c96b]">
                  {match.striker}*
                </span>
              )}
              {match.nonStriker && (
                <span className="text-[#e4efe9]">
                  <span className="text-[#7fa093]">· </span>
                  {match.nonStriker}
                </span>
              )}
              {match.bowler && (
                <span className="ml-auto text-[#98b4a8]">
                  Bowl:{" "}
                  <strong className="font-semibold text-white">
                    {match.bowler}
                  </strong>
                </span>
              )}
            </div>
          )}

          {/* Recent Balls Ribbon */}
          <div className="flex items-center gap-2.5 border-t border-[#72b296]/15 pt-3">
            <span className="shrink-0 text-[10px] font-bold tracking-wider text-[#98b4a8] uppercase">
              Last
            </span>
            <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
              {recentBalls.length === 0 ? (
                <span className="text-xs text-[#7fa093]">
                  Waiting for first ball...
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
            {currentOverBalls.length > 0 && (
              <span className="shrink-0 font-mono text-[11px] font-bold text-[#f2c96b]">
                O{match.currentOver}:{" "}
                {currentOverBalls.reduce((s, b) => s + Number(b.runs || 0), 0)}r
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Admin Live Controls */}
      {isAdmin && isLive && (
        <section className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#f2c96b]/35 bg-[#f2c96b]/10 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            <ShieldCheck size={16} className="shrink-0 text-[#f2c96b]" />
            <span className="font-bold text-[#fff3cf] uppercase">Admin Controls</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={simulating}
              onClick={handleSimulateBall}
              className="gold-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition hover:brightness-105 disabled:opacity-60"
            >
              {simulating ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Zap size={13} />
              )}
              Bowl
            </button>
            <button
              type="button"
              disabled={togglingSim}
              onClick={handleToggleServerSimulator}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition disabled:opacity-60 ${
                match.simulatorRunning
                  ? "border-rose-400/55 bg-rose-500/20 text-rose-200"
                  : "border-[#f2c96b]/55 bg-[#0c261e] text-[#f2c96b]"
              }`}
            >
              {togglingSim ? (
                <Loader2 size={13} className="animate-spin" />
              ) : match.simulatorRunning ? (
                <>
                  <Square size={11} fill="currentColor" /> Stop Auto
                </>
              ) : (
                <>
                  <Play size={11} fill="currentColor" /> Auto Sim
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Unified Mobile Tab Bar */}
      <div
        className="mt-4 grid grid-cols-5 gap-1 rounded-full border border-[#72b296]/20 bg-[#0c261e] p-1 lg:hidden"
        role="tablist"
        aria-label="Match sections"
      >
        {[
          { id: "live", label: "Live", icon: ListChecks },
          { id: "predict", label: "Predict", icon: Sparkles },
          { id: "chat", label: "Chat", icon: MessageSquare },
          { id: "ask", label: "Ask AI", icon: Bot },
          { id: "stats", label: "Stats", icon: BarChart3 },
        ].map(({ id: tabId, label, icon: Icon }) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={mobileView === tabId}
            onClick={() => setMobileView(tabId)}
            className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-bold transition ${
              mobileView === tabId
                ? "bg-white text-[#061a14] shadow"
                : "text-[#98b4a8] hover:text-white"
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {/* Main Broadcast Grid */}
      <div className="mt-4 grid gap-5 lg:mt-5 lg:grid-cols-12 lg:gap-6">
        {/* Left Column: Live Commentary, Overs, Scorecard */}
        <div
          className={`space-y-4 lg:col-span-8 lg:block ${
            mobileView === "live" || mobileView === "stats" ? "block" : "hidden"
          }`}
        >
          {/* Desktop Sub-Tabs */}
          <div className="hidden items-center gap-1 rounded-full border border-[#72b296]/20 bg-[#0c261e] p-1.5 lg:flex">
            {[
              { id: "commentary", label: "Live Commentary", icon: ListChecks },
              { id: "overs", label: "Over Breakdown", icon: BarChart3 },
              { id: "stats", label: "Scorecard & Stats", icon: Activity },
            ].map(({ id: tabId, label, icon: Icon }) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setMainTab(tabId)}
                className={`flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-5 text-sm font-bold transition ${
                  mainTab === tabId
                    ? "bg-white text-[#061a14] shadow"
                    : "text-[#a5c2b6] hover:bg-[#143d30] hover:text-white"
                }`}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>

          {/* Commentary Tab */}
          <div
            className={`space-y-3 ${
              mobileView === "live"
                ? "block"
                : mobileView === "stats"
                ? "hidden lg:block"
                : "hidden lg:block"
            } ${mainTab === "commentary" ? "lg:block" : "lg:hidden"}`}
          >
            {Array.isArray(match?.inningsSummaries) &&
              match.inningsSummaries.length > 0 && (
                <div className="space-y-3">
                  {[...match.inningsSummaries]
                    .sort((a, b) => b.innings - a.innings)
                    .map((item) => (
                      <div
                        key={item.innings}
                        className="animate-fade-up rounded-3xl border border-[#f2c96b]/40 bg-gradient-to-r from-[#f2c96b]/14 via-[#0d2d23] to-[#11382c] p-4 sm:p-5"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#f2c96b] uppercase">
                            <Trophy size={13} />
                            Inn {item.innings} AI Summary · {item.team}
                          </span>
                          <span className="rounded-full bg-[#061a14]/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#f5d88f]">
                            {item.scoreText}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-white">
                          {item.summary}
                        </p>
                        {Array.isArray(item.highlights) &&
                          item.highlights.length > 0 && (
                            <ul className="mt-2.5 space-y-1.5 text-xs text-[#d5e3dc]">
                              {item.highlights.map((hl, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2"
                                >
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#f2c96b]" />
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
              <div className="animate-fade-up rounded-3xl border border-[#72b296]/30 bg-gradient-to-r from-[#144032] via-[#0d2d23] to-[#0a221b] p-4">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#f2c96b] uppercase">
                    <Sparkles size={12} />
                    Latest AI Commentary
                  </span>
                  <span className="rounded-full bg-[#061a14]/70 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#d5e3dc]">
                    {aiSpotlight.over}.{aiSpotlight.ball}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed font-medium text-white sm:text-sm">
                  {aiSpotlight.text}
                </p>
              </div>
            )}

            {balls.length === 0 ? (
              <div className="stadium-card rounded-3xl border-dashed px-6 py-12 text-center">
                <Activity size={28} className="mx-auto mb-2.5 text-[#5c7c6f]" />
                <p className="font-semibold text-white">
                  No deliveries bowled yet
                </p>
                <p className="mt-1 text-xs text-[#87a699]">
                  {isAdmin
                    ? "Tap Bowl or Auto Sim above to start."
                    : "Live deliveries will stream here automatically."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {[...balls].reverse().map((ball) => {
                  const display = getBallDisplay(ball);
                  return (
                    <div
                      key={ball.seq}
                      className={`animate-fade-up flex items-start gap-3 rounded-2xl border p-3.5 sm:gap-3.5 sm:p-4 ${
                        ball.wicket
                          ? "border-rose-400/40 bg-rose-500/[0.08]"
                          : ball.batsmanRuns === 6
                          ? "border-[#f2c96b]/40 bg-[#f2c96b]/[0.07]"
                          : ball.batsmanRuns === 4
                          ? "border-sky-400/30 bg-sky-500/[0.06]"
                          : "border-[#72b296]/15 bg-[#0c261e]/90"
                      }`}
                    >
                      <div className="flex flex-col items-center gap-1 pt-0.5">
                        <span className="font-mono text-[11px] font-bold text-[#98b4a8] tabular-nums">
                          {ball.over}.{ball.ball}
                        </span>
                        <BallBadge ball={ball} size="md" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-lg font-extrabold text-white uppercase">
                            {ball.wicket
                              ? "WICKET!"
                              : ball.runs === 0
                              ? "Dot ball"
                              : `${ball.runs} run${ball.runs === 1 ? "" : "s"}`}
                          </span>
                          {ball.wicket && ball.dismissalType && (
                            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200 uppercase">
                              {ball.dismissalType}
                            </span>
                          )}
                          {display.extraTag && (
                            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                              {display.extraTag}
                            </span>
                          )}
                          <span className="rounded-full bg-[#061a14]/65 px-2 py-0.5 font-mono text-[10px] text-[#98b4a8]">
                            I{ball.innings || 1}
                          </span>
                          {ball.createdAt && (
                            <span className="ml-auto text-[10px] text-[#7fa093]">
                              {formatTime(ball.createdAt)}
                            </span>
                          )}
                        </div>

                        {(ball.bowler || ball.batter) && (
                          <p className="mt-0.5 text-[11px] text-[#98b4a8]">
                            {ball.bowler || "Bowler"} to{" "}
                            <span className="font-semibold text-white">
                              {ball.batter || "Batter"}
                            </span>
                          </p>
                        )}

                        <p className="mt-1 text-[13px] leading-relaxed text-[#d5e3dc]">
                          {ball.commentary && ball.commentary !== "Ball delivered."
                            ? ball.commentary
                            : ball.wicket
                            ? `Breakthrough! ${ball.batter || "Batter"} dismissed (${ball.dismissalType || "out"}).`
                            : ball.batsmanRuns === 6
                            ? "Launched cleanly over the rope for six!"
                            : ball.batsmanRuns === 4
                            ? "Crisply struck to the boundary for four."
                            : "Delivered cleanly."}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Over Breakdown */}
          <div
            className={`space-y-4 ${
              mobileView === "stats" ? "block" : "hidden"
            } ${mainTab === "overs" ? "lg:block" : "lg:hidden"}`}
          >
            <OverChart overs={overs} />

            {overs.length > 0 && (
              <div className="space-y-2.5">
                {[...overs].reverse().map((ov) => (
                  <div key={ov.key} className="stadium-card rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-lg font-extrabold text-white uppercase">
                          Inn {ov.innings} · Over {ov.over}
                        </span>
                        <span className="rounded-full bg-[#061a14]/70 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#c4d8cf]">
                          {ov.bucket}
                        </span>
                        {!ov.complete && (
                          <span className="gold-pill rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase">
                            Live
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 font-mono text-xs font-bold">
                        <span className="text-[#f2c96b]">{ov.runs}r</span>
                        {ov.wickets > 0 && (
                          <span className="text-rose-300">{ov.wickets}W</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {ov.balls.map((ball) => (
                        <BallBadge key={ball.seq} ball={ball} size="sm" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Scorecard & Stats */}
          <div
            className={`space-y-4 ${
              mobileView === "stats" ? "block" : "hidden"
            } ${mainTab === "stats" ? "lg:block" : "lg:hidden"}`}
          >
            {scorecards.batters.length > 0 && (
              <div className="stadium-card overflow-hidden rounded-3xl">
                <div className="border-b border-[#72b296]/15 px-4 py-3 sm:px-5">
                  <h3 className="font-display text-xl font-extrabold text-white uppercase">
                    {battingTeam} Batting
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left text-xs sm:text-sm">
                    <thead className="bg-[#061a14]/65 text-[10px] uppercase text-[#98b4a8]">
                      <tr>
                        <th className="px-4 py-2.5 sm:px-5">Batter</th>
                        <th className="px-2 py-2.5">Status</th>
                        <th className="px-2 py-2.5 text-right">R</th>
                        <th className="px-2 py-2.5 text-right">B</th>
                        <th className="px-2 py-2.5 text-right">4s</th>
                        <th className="px-2 py-2.5 text-right">6s</th>
                        <th className="px-4 py-2.5 text-right sm:px-5">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#72b296]/12">
                      {scorecards.batters.map((b) => (
                        <tr key={b.name} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-2.5 font-semibold text-white sm:px-5">
                            {b.name}
                            {b.name === match.striker && isLive && (
                              <span className="ml-1 text-[#f2c96b]">*</span>
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-[11px] text-[#98b4a8]">
                            {b.dismissal}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono font-bold text-[#f2c96b] tabular-nums">
                            {b.runs}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono text-[#98b4a8] tabular-nums">
                            {b.balls}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono text-sky-200 tabular-nums">
                            {b.fours}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono text-[#f5d88f] tabular-nums">
                            {b.sixes}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[#d5e3dc] tabular-nums sm:px-5">
                            {b.strikeRate}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {scorecards.bowlers.length > 0 && (
              <div className="stadium-card overflow-hidden rounded-3xl">
                <div className="border-b border-[#72b296]/15 px-4 py-3 sm:px-5">
                  <h3 className="font-display text-xl font-extrabold text-white uppercase">
                    {bowlingTeam} Bowling
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[400px] text-left text-xs sm:text-sm">
                    <thead className="bg-[#061a14]/65 text-[10px] uppercase text-[#98b4a8]">
                      <tr>
                        <th className="px-4 py-2.5 sm:px-5">Bowler</th>
                        <th className="px-2 py-2.5 text-right">O</th>
                        <th className="px-2 py-2.5 text-right">R</th>
                        <th className="px-2 py-2.5 text-right">W</th>
                        <th className="px-2 py-2.5 text-right">Wd/Nb</th>
                        <th className="px-4 py-2.5 text-right sm:px-5">Econ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#72b296]/12">
                      {scorecards.bowlers.map((bw) => (
                        <tr key={bw.name} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-2.5 font-semibold text-white sm:px-5">
                            {bw.name}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono text-[#d5e3dc] tabular-nums">
                            {bw.overs}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono text-[#d5e3dc] tabular-nums">
                            {bw.runs}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono font-bold text-rose-300 tabular-nums">
                            {bw.wickets}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono text-amber-200 tabular-nums">
                            {bw.wides}/{bw.noBalls}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[#f2c96b] tabular-nums sm:px-5">
                            {bw.economy.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              {[
                { label: "Total Runs", value: liveScore.runs, tone: "text-white" },
                { label: "Wickets", value: liveScore.wickets, tone: "text-rose-300" },
                { label: "Boundary %", value: `${stats.boundaryPct}%`, tone: "text-[#f2c96b]" },
                { label: "Dot Ball %", value: `${stats.dotPct}%`, tone: "text-[#d5e3dc]" },
              ].map((item) => (
                <div key={item.label} className="stadium-card rounded-2xl p-3.5 sm:p-4">
                  <p className="text-[11px] font-medium text-[#98b4a8]">
                    {item.label}
                  </p>
                  <p className={`mt-1 font-score text-3xl font-extrabold ${item.tone}`}>
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="stadium-card rounded-3xl p-4 sm:p-5">
              <h3 className="font-display text-xl font-extrabold text-white uppercase">
                Extras Breakdown ({stats.totalExtras})
              </h3>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {[
                  { label: "Wd", value: stats.wides },
                  { label: "Nb", value: stats.noBalls },
                  { label: "B", value: stats.byes },
                  { label: "Lb", value: stats.legByes },
                ].map((ex) => (
                  <div
                    key={ex.label}
                    className="stadium-subcard rounded-2xl p-3 text-center"
                  >
                    <p className="text-[10px] font-semibold text-[#98b4a8] uppercase">
                      {ex.label}
                    </p>
                    <p className="mt-0.5 font-score text-2xl font-extrabold text-[#f2c96b]">
                      {ex.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Interactive Rail */}
        <aside
          className={`lg:col-span-4 lg:block ${
            mobileView === "predict" ||
            mobileView === "chat" ||
            mobileView === "ask"
              ? "block"
              : "hidden"
          }`}
        >
          <div className="space-y-4 lg:sticky lg:top-20">
            {/* Desktop Side Tabs */}
            <div className="hidden grid-cols-4 gap-1 rounded-full border border-[#72b296]/20 bg-[#0c261e] p-1 lg:grid">
              {[
                { id: "predict", label: "Predict", icon: Sparkles },
                { id: "chat", label: "Chat", icon: MessageSquare },
                { id: "ask", label: "Ask AI", icon: Bot },
                { id: "board", label: "Ranks", icon: Trophy },
              ].map(({ id: tabId, label, icon: Icon }) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setSideTab(tabId)}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-bold transition ${
                    sideTab === tabId
                      ? "bg-white text-[#061a14] shadow"
                      : "text-[#98b4a8] hover:bg-[#143d30] hover:text-white"
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>

            <div
              className={`${mobileView === "predict" ? "block" : "hidden"} ${
                sideTab === "predict" ? "lg:block" : "lg:hidden"
              }`}
            >
              <PredictionPanel
                match={match}
                balls={balls}
                leaderboard={leaderboard}
                scoredSignal={scoredSignal}
                onMatchRefresh={refreshMatchMeta}
              />
            </div>

            <div
              className={`${mobileView === "chat" ? "block" : "hidden"} ${
                sideTab === "chat" ? "lg:block" : "lg:hidden"
              }`}
            >
              <ChatPanel matchId={match.matchId} incomingChat={incomingChat} />
            </div>

            <div
              className={`${mobileView === "ask" ? "block" : "hidden"} ${
                sideTab === "ask" ? "lg:block" : "lg:hidden"
              }`}
            >
              <AskMatchPanel
                key={match.matchId}
                matchId={match.matchId}
                match={match}
              />
            </div>

            <div className={sideTab === "board" ? "hidden lg:block" : "hidden"}>
              <div className="stadium-card rounded-3xl p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 font-display text-lg font-extrabold text-white uppercase">
                    <Trophy size={15} className="text-[#f2c96b]" />
                    Match Ranks
                  </h3>
                  <Link
                    to="/leaderboard"
                    className="text-[11px] font-semibold text-[#f2c96b] hover:underline"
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
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
