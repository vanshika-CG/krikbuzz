import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Trophy,
  Sparkles,
  MessageSquare,
  RefreshCw,
  Search,
  Radio,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { getMatchesApi, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import MatchCard from "../components/MatchCard";

export default function Home() {
  const { isAdmin } = useAuth();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const fetchMatches = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      setError("");
      const { data } = await getMatchesApi();
      setMatches(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Unable to load matches. Check whether the backend server is running."
        )
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMatches();
    const interval = setInterval(() => fetchMatches(false), 10000);
    return () => clearInterval(interval);
  }, [fetchMatches]);

  const liveCount = useMemo(
    () => matches.filter((m) => m.status === "live").length,
    [matches]
  );

  const featuredMatch = useMemo(
    () => matches.find((m) => m.status === "live") || matches[0] || null,
    [matches]
  );

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (filter !== "all" && m.status !== filter) return false;
      if (!q) return true;
      return (
        String(m.matchId || "").toLowerCase().includes(q) ||
        String(m.team1 || "").toLowerCase().includes(q) ||
        String(m.team2 || "").toLowerCase().includes(q)
      );
    });
  }, [matches, filter, query]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Broadcast Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-br from-[#0d182d] via-[#0a1222] to-[#081520] p-6 sm:p-10">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-60 w-60 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
              <Radio size={13} className="animate-pulse" />
              Real-Time Socket.IO Broadcast
            </div>

            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Every Ball. Every Run.{" "}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-300 to-sky-300 bg-clip-text text-transparent">
                Every Moment.
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Stream live ball-by-ball commentary, lock in next-over run
              predictions, chat with fans under AI moderation, and ask the match
              analyst anything in real time.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {featuredMatch && (
                <Link
                  to={`/match/${encodeURIComponent(featuredMatch.matchId)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
                >
                  Watch {featuredMatch.team1} vs {featuredMatch.team2}
                  <ArrowRight size={16} />
                </Link>
              )}
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-800"
              >
                <Trophy size={16} className="text-amber-400" />
                View Leaderboard
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/20"
                >
                  <ShieldCheck size={16} />
                  Admin Studio
                </Link>
              )}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-3 sm:min-w-[300px]">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-4 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-slate-400">Matches</p>
              <p className="mt-1 font-score text-2xl font-bold text-white">
                {loading ? "–" : matches.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-4 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-slate-400">Live Now</p>
              <p className="mt-1 font-score text-2xl font-bold text-emerald-400">
                {loading ? "–" : liveCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-4 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-slate-400">AI Feed</p>
              <p className="mt-1 font-display text-lg font-bold text-sky-300">
                Active
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Match Centre Listing */}
      <section className="mt-10">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Live & Recent Matches
            </h2>
            <p className="mt-0.5 text-sm text-slate-400">
              Auto-syncs every 10s · Click any match for real-time updates
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-500"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search team or ID..."
                className="w-44 rounded-xl border border-slate-800 bg-[#0d1526] py-2 pr-3 pl-8 text-xs text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 sm:w-52"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex rounded-xl border border-slate-800 bg-[#0d1526] p-1">
              {["all", "live", "completed"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    filter === tab
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchMatches(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0d1526] px-3 py-2 text-xs font-semibold text-emerald-400 transition hover:border-emerald-500/40"
            >
              <RefreshCw
                size={13}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="skeleton h-60 rounded-2xl border border-slate-800"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-center">
            <p className="text-sm font-medium text-rose-200">{error}</p>
            <button
              type="button"
              onClick={() => fetchMatches(true)}
              className="mt-4 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
            >
              Try Again
            </button>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0d1526]/60 p-10 text-center">
            <Activity size={30} className="mx-auto mb-3 text-slate-600" />
            <p className="font-semibold text-slate-200">
              No matches match your filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {matches.length === 0
                ? "Create your first live match in the Admin Studio."
                : "Try clearing the search query or switching tabs."}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredMatches.map((match) => (
              <MatchCard key={match._id || match.matchId} match={match} />
            ))}
          </div>
        )}
      </section>

      {/* Feature Highlights */}
      <section className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Activity,
            title: "Live Replay Engine",
            text: "Seamless Socket.IO sequence replay so you never miss a single ball after reconnecting.",
            color: "text-emerald-400 bg-emerald-500/15",
          },
          {
            icon: Trophy,
            title: "Over Predictions",
            text: "Pick 0–5, 6–10, or 11+ runs for the next over with atomic lock timing & instant scoring.",
            color: "text-amber-400 bg-amber-500/15",
          },
          {
            icon: Sparkles,
            title: "AI Commentary & Q&A",
            text: "Gemini-powered delivery commentary and an interactive analyst grounded in live balls.",
            color: "text-sky-400 bg-sky-500/15",
          },
          {
            icon: MessageSquare,
            title: "Moderated Fan Chat",
            text: "Real-time crowd chat protected by rate limiting and automated AI content moderation.",
            color: "text-violet-400 bg-violet-500/15",
          },
        ].map(({ icon: Icon, title, text, color }) => (
          <div
            key={title}
            className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/75 p-5"
          >
            <div
              className={`mb-3.5 inline-flex h-10 w-10 items-center justify-center rounded-xl ${color}`}
            >
              <Icon size={20} />
            </div>
            <h3 className="font-display text-base font-bold text-white">
              {title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {text}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
