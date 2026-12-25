import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy, RefreshCw, Crown, Medal, ArrowRight, Globe } from "lucide-react";
import {
  getMatchesApi,
  getLeaderboardApi,
  getGlobalLeaderboardApi,
  getErrorMessage,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import LeaderboardTable from "../components/LeaderboardTable";

export default function Leaderboard() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [scope, setScope] = useState("global");
  const [leaderboard, setLeaderboard] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadMatches = async () => {
      try {
        const { data } = await getMatchesApi();
        const list = Array.isArray(data) ? data : [];
        if (active) setMatches(list);
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Unable to load matches."));
      } finally {
        if (active) setLoadingMatches(false);
      }
    };
    loadMatches();
    return () => {
      active = false;
    };
  }, []);

  const fetchBoard = useCallback(async (selectedScope) => {
    try {
      setLoadingBoard(true);
      setError("");
      const { data } =
        selectedScope === "global"
          ? await getGlobalLeaderboardApi()
          : await getLeaderboardApi(selectedScope);
      setLeaderboard(Array.isArray(data?.leaderboard) ? data.leaderboard : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load leaderboard."));
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchBoard(scope), 0);
    return () => clearTimeout(timer);
  }, [scope, fetchBoard]);

  const top3 = leaderboard.slice(0, 3);
  const selectedMatch =
    scope !== "global" ? matches.find((m) => m.matchId === scope) : null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="gold-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase">
            <Trophy size={12} />
            Standings
          </span>
          <h1 className="mt-2.5 font-display text-4xl font-extrabold text-white uppercase sm:text-5xl">
            {scope === "global" ? "Global Ranks" : "Match Ranks"}
          </h1>
          <p className="mt-1 text-xs text-[#98b4a8] sm:text-sm">
            10 pts exact · 3 pts close · Updates after every over
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            aria-label="Select leaderboard scope"
            className="min-h-[42px] flex-1 rounded-full border border-[#72b296]/25 bg-[#0c261e] px-4 text-sm font-medium text-white outline-none transition focus:border-[#f2c96b] sm:flex-none"
          >
            <option value="global">All Matches (Global)</option>
            {matches.map((m) => (
              <option key={m.matchId} value={m.matchId}>
                {m.team1} vs {m.team2} (#{m.matchId})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => fetchBoard(scope)}
            disabled={loadingBoard}
            aria-label="Refresh leaderboard"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#f2c96b]/35 bg-[#0c261e] px-4 text-xs font-semibold text-[#f2c96b] transition hover:border-[#f2c96b] disabled:opacity-50"
          >
            <RefreshCw size={14} className={loadingBoard ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {scope === "global" ? (
        <div className="stadium-card mt-5 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs sm:px-5 sm:text-sm">
          <span className="inline-flex items-center gap-2 text-[#d5e3dc]">
            <Globe size={15} className="shrink-0 text-[#f2c96b]" />
            Across <strong className="text-white">{matches.length}</strong> match
            {matches.length === 1 ? "" : "es"}
          </span>
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#f2c96b] hover:underline"
          >
            Matches
            <ArrowRight size={14} />
          </Link>
        </div>
      ) : (
        selectedMatch && (
          <div className="stadium-card mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <span className="font-display text-xl font-extrabold text-white uppercase">
                {selectedMatch.team1} vs {selectedMatch.team2}
              </span>
              <span className="font-mono text-xs text-[#f2c96b]">
                {selectedMatch.score?.runs ?? selectedMatch.totalRuns ?? 0}/
                {selectedMatch.score?.wickets ?? selectedMatch.wickets ?? 0} (
                {selectedMatch.score?.overs ?? "0.0"})
              </span>
            </div>
            <Link
              to={`/match/${encodeURIComponent(selectedMatch.matchId)}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#f2c96b] hover:underline"
            >
              Predict
              <ArrowRight size={14} />
            </Link>
          </div>
        )
      )}

      {error && (
        <div className="mt-5 rounded-2xl border border-rose-500/35 bg-rose-500/15 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loadingMatches || loadingBoard ? (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-32 rounded-3xl" />
            ))}
          </div>
          <div className="skeleton h-64 rounded-3xl" />
        </div>
      ) : (
        <>
          {top3.length > 0 && (
            <section className="mt-5 grid grid-cols-3 gap-2.5 sm:mt-6 sm:gap-4">
              {top3.map((player, idx) => {
                const styles = [
                  {
                    border:
                      "border-[#f2c96b]/60 bg-gradient-to-b from-[#f2c96b]/20 to-[#0c261e]",
                    icon: Crown,
                    iconColor: "text-[#f2c96b]",
                    label: "#1",
                  },
                  {
                    border:
                      "border-white/30 bg-gradient-to-b from-white/10 to-[#0c261e]",
                    icon: Medal,
                    iconColor: "text-white",
                    label: "#2",
                  },
                  {
                    border:
                      "border-amber-600/45 bg-gradient-to-b from-amber-600/15 to-[#0c261e]",
                    icon: Medal,
                    iconColor: "text-amber-300",
                    label: "#3",
                  },
                ][idx];
                const Icon = styles.icon;
                return (
                  <div
                    key={player.userId || idx}
                    className={`rounded-3xl border p-3 text-center sm:p-5 ${styles.border}`}
                  >
                    <Icon size={20} className={`mx-auto ${styles.iconColor}`} />
                    <p className="mt-1.5 text-[10px] font-bold tracking-wider text-[#98b4a8] uppercase">
                      {styles.label}
                    </p>
                    <p className="mt-1 truncate font-display text-sm font-extrabold text-white uppercase sm:text-xl">
                      {player.name}
                    </p>
                    <p className="mt-1 font-score text-2xl font-extrabold text-[#f2c96b] sm:text-4xl">
                      {player.totalPoints}
                      <span className="ml-0.5 font-sans text-[10px] font-medium text-[#98b4a8] sm:text-xs">
                        pts
                      </span>
                    </p>
                  </div>
                );
              })}
            </section>
          )}

          <section className="mt-5">
            <LeaderboardTable
              leaderboard={leaderboard}
              currentUserId={user?.id}
            />
          </section>
        </>
      )}
    </main>
  );
}
