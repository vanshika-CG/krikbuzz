import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Radio,
  RefreshCw,
  Search,
  Trophy,
} from "lucide-react";
import { getMatchesApi, getErrorMessage } from "../services/api";
import MatchCard from "../components/MatchCard";
import TeamAvatar from "../components/TeamAvatar";
import cricketHero from "../assets/cricket-hero.jpg";

function getWeekStrip(anchorDate) {
  const start = new Date(anchorDate);
  start.setDate(start.getDate() - start.getDay());
  const labels = ["S", "M", "T", "W", "T", "F", "S"];
  return labels.map((label, idx) => {
    const d = new Date(start);
    d.setDate(start.getDate() + idx);
    return {
      key: d.toISOString().slice(0, 10),
      label,
      day: d.getDate(),
      date: d,
    };
  });
}

export default function Home() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [weekAnchor, setWeekAnchor] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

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

  const weekDays = useMemo(() => getWeekStrip(weekAnchor), [weekAnchor]);
  const monthLabel = useMemo(
    () =>
      weekAnchor.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    [weekAnchor]
  );

  const shiftWeek = (delta) => {
    const next = new Date(weekAnchor);
    next.setDate(next.getDate() + delta * 7);
    setWeekAnchor(next);
  };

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
  const featuredInn1 =
    featuredMatch?.innings1Score || (featuredIsSecond ? null : featuredScore);

  return (
    <main className="mx-auto max-w-7xl md:px-6 md:py-6">
      {/* Split Stadium Showcase on Desktop / Stacked Full-Bleed Reference Layout on Mobile */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN — Mirrors Screen 1 of Reference Image */}
        <section className="relative overflow-hidden bg-[#061a14] md:rounded-[32px] md:border md:border-[#72b296]/20 md:shadow-2xl lg:col-span-5">
          {/* Dramatic Batsman Hero */}
          <div className="relative h-[430px] w-full overflow-hidden sm:h-[470px]">
            <img
              src={cricketHero}
              alt="Cricket batsman swinging under stadium floodlights"
              className="h-full w-full object-cover object-top"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061a14] via-[#061a14]/35 to-transparent" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061a14]/80 via-transparent to-transparent" />

            {/* Mobile Top Mini Brand */}
            <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-4 md:hidden">
              <span className="flex items-center gap-1.5 font-display text-xl font-extrabold tracking-wide text-white uppercase italic drop-shadow">
                <Activity size={17} className="text-[#f2c96b]" />
                KRIK<span className="text-[#f2c96b]">BUZZ</span>
              </span>
              <span className="gold-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#061a14]" />
                Live
              </span>
            </div>

            {/* Bold Italic Headline + Gold-Outlined Pill */}
            <div className="absolute inset-x-0 bottom-5 px-5 sm:px-6">
              <h1 className="font-display text-6xl leading-[0.88] font-extrabold tracking-tight text-white uppercase italic drop-shadow-lg sm:text-7xl">
                CRICKET
              </h1>
              <Link
                to={
                  featuredMatch
                    ? `/match/${encodeURIComponent(featuredMatch.matchId)}`
                    : "/match/demo"
                }
                className="gold-outline-pill mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-bold tracking-wider uppercase backdrop-blur-sm transition hover:border-[#f2c96b] hover:bg-[#0c2a21]/90"
              >
                <Trophy size={15} className="text-[#f2c96b]" />
                {featuredMatch ? `KPL · #${featuredMatch.matchId}` : "KPL Live"}
                <ChevronRight size={15} className="text-[#f2c96b]" />
              </Link>
            </div>
          </div>

          {/* Featured Match Card Docked Underneath Hero (Exact Reference Pattern) */}
          <div className="relative z-10 -mt-2 px-4 pb-5 sm:px-6">
            {loading ? (
              <div className="skeleton h-48 rounded-3xl" />
            ) : featuredMatch ? (
              <Link
                to={`/match/${encodeURIComponent(featuredMatch.matchId)}`}
                className="stadium-card block rounded-3xl p-4 transition hover:border-[#f2c96b]/50 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                    <TeamAvatar name={featuredMatch.team1} size="lg" />
                    <p className="mt-2 w-full truncate font-display text-lg font-extrabold text-white uppercase">
                      {featuredMatch.team1}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-center px-1">
                    <span className="font-display text-xs font-bold tracking-[0.22em] text-[#7fa093] uppercase">
                      VS
                    </span>
                    <p className="mt-1 font-score text-2xl font-extrabold text-[#f2c96b] tabular-nums">
                      {featuredScore.runs ?? featuredMatch.totalRuns ?? 0}/
                      {featuredScore.wickets ?? featuredMatch.wickets ?? 0}
                    </p>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                    <TeamAvatar name={featuredMatch.team2} size="lg" />
                    <p className="mt-2 w-full truncate font-display text-lg font-extrabold text-white uppercase">
                      {featuredMatch.team2}
                    </p>
                  </div>
                </div>

                {/* 3-Column Metrics Strip mirroring reference 1.65 / 2.80 / 2.35 */}
                <div className="mt-4 grid grid-cols-3 divide-x divide-[#72b296]/20 border-y border-[#72b296]/15 py-3 text-center">
                  <div>
                    <p className="text-[11px] font-medium text-[#98b4a8]">
                      Run Rate
                    </p>
                    <p className="mt-0.5 font-score text-2xl font-extrabold text-white tabular-nums">
                      {Number(featuredScore.runRate || 0).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#98b4a8]">
                      Over
                    </p>
                    <p className="mt-0.5 font-score text-2xl font-extrabold text-[#f2c96b] tabular-nums">
                      {featuredScore.overs ?? "0.0"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#98b4a8]">
                      {featuredIsSecond && featuredMatch.target
                        ? "Target"
                        : "1st Inn"}
                    </p>
                    <p className="mt-0.5 font-score text-2xl font-extrabold text-white tabular-nums">
                      {featuredIsSecond && featuredMatch.target
                        ? featuredMatch.target
                        : featuredInn1?.runs ?? featuredScore.runs ?? 0}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#98b4a8]">
                  <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#f2c96b]" />
                    <span className="truncate">
                      {featuredMatch.result
                        ? featuredMatch.result
                        : featuredMatch.status === "live"
                        ? `Live · Innings ${featuredMatch.innings || 1} of 2 · ${featuredMatch.maxOvers || 20} overs`
                        : "Match completed"}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#f2c96b]">
                    Watch
                    <ChevronRight size={14} />
                  </span>
                </div>
              </Link>
            ) : (
              <div className="stadium-card rounded-3xl p-6 text-center text-sm text-[#98b4a8]">
                No matches available yet.
              </div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN — Mirrors Screen 2 Calendar + MATCH SCHEDULE */}
        <section id="schedule" className="px-4 pt-2 pb-6 sm:px-0 lg:col-span-7 lg:pt-0">
          {/* Calendar Strip Header */}
          <div className="stadium-card rounded-3xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => shiftWeek(-1)}
                aria-label="Previous week"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#113429] text-[#d5e3dc] transition hover:bg-[#184839] hover:text-white"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="font-display text-xl font-bold tracking-wide text-white uppercase">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={() => shiftWeek(1)}
                aria-label="Next week"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#113429] text-[#d5e3dc] transition hover:bg-[#184839] hover:text-white"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center">
              {weekDays.map((item) => {
                const active = item.key === selectedDayKey;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedDayKey(item.key)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-full py-2 transition ${
                      active
                        ? "border-2 border-[#f2c96b] bg-[#143d30] text-white shadow-lg shadow-[#f2c96b]/15"
                        : "text-[#98b4a8] hover:bg-[#103227] hover:text-white"
                    }`}
                  >
                    <span className="text-[11px] font-semibold">{item.label}</span>
                    <span
                      className={`font-display text-base font-extrabold tabular-nums ${
                        active ? "text-[#f2c96b]" : "text-white"
                      }`}
                    >
                      {item.day}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MATCH SCHEDULE Header + Gold Live Pill */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-4xl leading-none font-extrabold tracking-wide text-white uppercase">
                Match Schedule
              </h2>
              {featuredMatch?.status === "live" && (
                <Link
                  to={`/match/${encodeURIComponent(featuredMatch.matchId)}`}
                  className="gold-pill mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold tracking-wide transition hover:brightness-105"
                >
                  <Radio size={13} />
                  Live — Over {featuredMatch.currentOver || 1}.
                  {featuredMatch.legalBallsInOver || 0}
                </Link>
              )}
            </div>

            <button
              type="button"
              onClick={() => fetchMatches(true)}
              className="inline-flex min-h-[38px] w-fit items-center gap-1.5 rounded-full border border-[#f2c96b]/35 bg-[#0c261e] px-3.5 text-xs font-semibold text-[#f2c96b] transition hover:border-[#f2c96b]"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {/* Search & Filter Controls */}
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#7fa093]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search team or match ID..."
                className="min-h-[42px] w-full rounded-full border border-[#72b296]/25 bg-[#0c261e] pr-4 pl-10 text-sm text-white placeholder-[#698b7d] outline-none transition focus:border-[#f2c96b]"
              />
            </div>
            <div className="no-scrollbar flex w-fit max-w-full overflow-x-auto rounded-full border border-[#72b296]/20 bg-[#0c261e] p-1">
              {["all", "live", "scheduled", "completed"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`min-h-[34px] shrink-0 rounded-full px-3.5 text-xs font-bold capitalize transition ${
                    filter === tab
                      ? "bg-white text-[#061a14] shadow"
                      : "text-[#98b4a8] hover:text-white"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Matches List */}
          <div className="mt-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-20 rounded-2xl" />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-500/35 bg-rose-500/15 p-6 text-center">
                <p className="text-sm font-medium text-rose-200">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchMatches(true)}
                  className="gold-pill mt-4 inline-flex min-h-[40px] items-center rounded-full px-5 text-xs font-bold"
                >
                  Try Again
                </button>
              </div>
            ) : filteredMatches.length === 0 ? (
              <div className="stadium-card rounded-3xl border-dashed px-6 py-12 text-center">
                <Activity size={28} className="mx-auto mb-2.5 text-[#5c7c6f]" />
                <p className="font-semibold text-white">No matches found</p>
                <p className="mt-1 text-xs text-[#87a699]">
                  {matches.length === 0
                    ? "Create your first match in the Admin Studio."
                    : "Try clearing the search query or switching tabs."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Primary Match Cards Grid */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {filteredMatches.slice(0, 2).map((match) => (
                    <MatchCard key={match._id || match.matchId} match={match} />
                  ))}
                </div>

                {/* Additional Matches in Reference Compact "Upcoming" Row Style */}
                {filteredMatches.length > 2 && (
                  <div className="pt-2">
                    <h3 className="mb-2.5 font-display text-xl font-bold text-white uppercase">
                      More Matches
                    </h3>
                    <div className="space-y-2.5">
                      {filteredMatches.slice(2).map((match) => (
                        <MatchCard
                          key={match._id || match.matchId}
                          match={match}
                          compact
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
