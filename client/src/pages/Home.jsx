import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Trophy,
  Sparkles,
  MessageSquare,
  RefreshCw,
  Search,
  ChevronRight,
  Radio,
} from "lucide-react";
import { getMatchesApi, getErrorMessage } from "../services/api";
import MatchCard from "../components/MatchCard";
import TeamAvatar from "../components/TeamAvatar";

export default function Home() {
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
    const initial = setTimeout(() => fetchMatches(false), 0);
    const interval = setInterval(() => fetchMatches(false), 10000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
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

  const featuredIsSecond = (featuredMatch?.innings || 1) === 2;
  const featuredScore = featuredMatch?.score || {};
  const featuredBatting = featuredIsSecond
    ? featuredMatch?.team2
    : featuredMatch?.team1;
  const featuredBowling = featuredIsSecond
    ? featuredMatch?.team1
    : featuredMatch?.team2;

  return (
    <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-8">
      {/* Compact Phone-First Featured Match Hero */}
      {featuredMatch && !loading ? (
        <Link
          to={`/match/${encodeURIComponent(featuredMatch.matchId)}`}
          className="group relative block overflow-hidden rounded-3xl border border-white/[0.1] bg-gradient-to-br from-[#101c2e] via-[#0d1522] to-[#081918] p-5 shadow-2xl transition active:scale-[0.995] sm:p-8"
        >
          <div className="pointer-events-none absolute -top-20 -right-16 h-60 w-60 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400" />

          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {featuredMatch.status === "live" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-rose-300 uppercase">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-rose-500" />
                    </span>
                    Featured Live
                  </span>
                ) : (
                  <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                    Recent Match
                  </span>
                )}
                <span className="font-mono text-[11px] text-slate-400">
                  #{featuredMatch.matchId} · Inn {featuredMatch.innings || 1} of 2
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 sm:justify-start sm:gap-8">
                <div className="flex items-center gap-3">
                  <TeamAvatar name={featuredBatting} size="lg" />
                  <div>
                    <p className="font-display text-lg font-bold text-white sm:text-2xl">
                      {featuredBatting}
                    </p>
                    <p className="text-xs font-medium text-emerald-400">
                      vs {featuredBowling}
                    </p>
                  </div>
                </div>

                <div className="text-right sm:text-left">
                  <p className="font-score text-4xl leading-none font-bold text-white sm:text-5xl">
                    {featuredScore.runs ?? featuredMatch.totalRuns ?? 0}
                    <span className="text-slate-500">/</span>
                    {featuredScore.wickets ?? featuredMatch.wickets ?? 0}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                    ({featuredScore.overs ?? "0.0"}/{featuredMatch.maxOvers || 20} ov) · RR{" "}
                    <span className="text-emerald-300">
                      {Number(featuredScore.runRate || 0).toFixed(2)}
                    </span>
                  </p>
                </div>
              </div>

              {featuredMatch.result ? (
                <p className="mt-3 text-xs font-semibold text-amber-200 sm:text-sm">
                  {featuredMatch.result}
                </p>
              ) : featuredIsSecond && featuredMatch.requiredRuns !== null ? (
                <p className="mt-3 text-xs font-semibold text-sky-200 sm:text-sm">
                  Target {featuredMatch.target} · Need {featuredMatch.requiredRuns} from{" "}
                  {featuredMatch.ballsRemaining} balls
                </p>
              ) : (
                <p className="mt-3 text-xs text-slate-300 sm:text-sm">
                  Ball-by-ball AI commentary, live over predictions & moderated fan chat.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
              <div className="flex items-center gap-4 text-xs lg:gap-5">
                <div>
                  <p className="text-[10px] tracking-wider text-slate-400 uppercase">
                    Live Now
                  </p>
                  <p className="font-score text-xl font-bold text-emerald-400">
                    {liveCount}
                  </p>
                </div>
                <div className="h-7 w-px bg-white/[0.1]" />
                <div>
                  <p className="text-[10px] tracking-wider text-slate-400 uppercase">
                    Matches
                  </p>
                  <p className="font-score text-xl font-bold text-white">
                    {matches.length}
                  </p>
                </div>
              </div>

              <span className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-emerald-400 px-4 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition group-hover:bg-emerald-300 sm:px-5 sm:text-sm">
                <Radio size={14} />
                Open Match
                <ChevronRight size={15} />
              </span>
            </div>
          </div>
        </Link>
      ) : loading ? (
        <div className="skeleton h-48 rounded-3xl" />
      ) : null}

      {/* Match Centre Listing */}
      <section className="mt-6 sm:mt-8">
        <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
              Matches
            </h1>
            <button
              type="button"
              onClick={() => fetchMatches(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0f1520] px-3 text-xs font-semibold text-emerald-400 transition hover:border-emerald-400/40 sm:hidden"
              aria-label="Refresh matches"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              Sync
            </button>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:flex-none">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search team or match ID..."
                className="min-h-[42px] w-full rounded-full border border-white/[0.08] bg-[#0f1520] pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-400 sm:w-56"
              />
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              <div className="flex rounded-full border border-white/[0.08] bg-[#0f1520] p-1">
                {["all", "live", "completed"].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold capitalize transition ${
                      filter === tab
                        ? "bg-emerald-400 text-slate-950"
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
                className="hidden min-h-[42px] items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0f1520] px-4 text-xs font-semibold text-emerald-400 transition hover:border-emerald-400/40 sm:inline-flex"
              >
                <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-52 rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-center">
            <p className="text-sm font-medium text-rose-200">{error}</p>
            <button
              type="button"
              onClick={() => fetchMatches(true)}
              className="mt-4 inline-flex min-h-[42px] items-center rounded-full bg-rose-500/20 px-5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
            >
              Try Again
            </button>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="surface-card rounded-2xl border-dashed px-6 py-12 text-center">
            <Activity size={28} className="mx-auto mb-3 text-slate-600" />
            <p className="font-semibold text-slate-200">No matches found</p>
            <p className="mt-1 text-xs text-slate-500">
              {matches.length === 0
                ? "Create your first match in the Admin Studio."
                : "Try clearing the search query or switching tabs."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredMatches.map((match) => (
              <MatchCard key={match._id || match.matchId} match={match} />
            ))}
          </div>
        )}
      </section>

      {/* Feature Strip (compact 2x2 on phones, 4-col on desktop) */}
      <section className="mt-8 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-4 lg:grid-cols-4">
        {[
          {
            icon: Activity,
            title: "Zero-Miss Replay",
            text: "Instant WS sequence replay on reconnect.",
            color: "text-emerald-400 bg-emerald-400/15",
          },
          {
            icon: Trophy,
            title: "Over Predictions",
            text: "Pick 0–5, 6–10, or 11+ & climb ranks.",
            color: "text-amber-400 bg-amber-400/15",
          },
          {
            icon: Sparkles,
            title: "AI Commentary",
            text: "Grounded ball notes, voice Q&A & highlights.",
            color: "text-sky-400 bg-sky-400/15",
          },
          {
            icon: MessageSquare,
            title: "Moderated Chat",
            text: "Realtime crowd banter with AI safety.",
            color: "text-violet-400 bg-violet-400/15",
          },
        ].map(({ icon: Icon, title, text, color }) => (
          <div key={title} className="surface-card rounded-2xl p-4 sm:p-5">
            <div
              className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl ${color}`}
            >
              <Icon size={18} />
            </div>
            <h2 className="font-display text-sm font-bold text-white sm:text-base">
              {title}
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400 sm:text-xs">
              {text}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
