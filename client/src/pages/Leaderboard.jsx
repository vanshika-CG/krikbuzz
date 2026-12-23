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
  const [scope, setScope] = useState("global"); // "global" | matchId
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
        if (!active) return;
        setMatches(list);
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
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Trophy size={13} />
            Predictor Standings
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
            {scope === "global" ? "Global Leaderboard" : "Match Leaderboard"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            10 pts for exact bucket · 3 pts for adjacent bucket · Updated after
            every completed over
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#0d1526] px-3.5 py-2.5 text-sm font-medium text-white outline-none transition focus:border-emerald-500"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0d1526] px-3.5 py-2.5 text-xs font-semibold text-emerald-400 transition hover:border-emerald-500/40 disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={loadingBoard ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Scope Banner */}
      {scope === "global" ? (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#0d1526]/80 px-5 py-3.5 text-sm">
          <span className="inline-flex items-center gap-2 text-slate-200">
            <Globe size={16} className="text-emerald-400" />
            Combined standings across{" "}
            <strong className="text-white">{matches.length}</strong> match
            {matches.length === 1 ? "" : "es"}
          </span>
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Browse Matches
            <ArrowRight size={14} />
          </Link>
        </div>
      ) : (
        selectedMatch && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#0d1526]/80 px-5 py-3.5">
            <div className="flex items-center gap-3 text-sm">
              <span className="font-display font-bold text-white">
                {selectedMatch.team1} vs {selectedMatch.team2}
              </span>
              <span className="font-mono text-xs text-emerald-300">
                {selectedMatch.score?.runs ?? selectedMatch.totalRuns ?? 0}/
                {selectedMatch.score?.wickets ?? selectedMatch.wickets ?? 0} (
                {selectedMatch.score?.overs ?? "0.0"} ov)
              </span>
            </div>
            <Link
              to={`/match/${encodeURIComponent(selectedMatch.matchId)}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Make Predictions
              <ArrowRight size={14} />
            </Link>
          </div>
        )
      )}

      {error && (
        <div className="mt-6 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loadingMatches || loadingBoard ? (
        <div className="mt-8 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-36 rounded-2xl" />
            ))}
          </div>
          <div className="skeleton h-64 rounded-2xl" />
        </div>
      ) : (
        <>
          {top3.length > 0 && (
            <section className="mt-8 grid gap-4 sm:grid-cols-3">
              {top3.map((player, idx) => {
                const styles = [
                  {
                    border:
                      "border-amber-400/50 bg-gradient-to-b from-amber-500/15 to-[#0d1526]",
                    icon: Crown,
                    iconColor: "text-amber-300",
                    label: "1st Place",
                  },
                  {
                    border:
                      "border-slate-400/40 bg-gradient-to-b from-slate-400/10 to-[#0d1526]",
                    icon: Medal,
                    iconColor: "text-slate-200",
                    label: "2nd Place",
                  },
                  {
                    border:
                      "border-orange-500/40 bg-gradient-to-b from-orange-500/12 to-[#0d1526]",
                    icon: Medal,
                    iconColor: "text-orange-300",
                    label: "3rd Place",
                  },
                ][idx];
                const Icon = styles.icon;
                return (
                  <div
                    key={player.userId || idx}
                    className={`rounded-2xl border p-5 text-center ${styles.border}`}
                  >
                    <Icon size={24} className={`mx-auto ${styles.iconColor}`} />
                    <p className="mt-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      {styles.label}
                    </p>
                    <p className="mt-1 truncate font-display text-lg font-bold text-white">
                      {player.name}
                    </p>
                    <p className="mt-2 font-score text-3xl font-bold text-emerald-300">
                      {player.totalPoints}
                      <span className="ml-1 font-sans text-xs font-medium text-slate-400">
                        pts
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {player.correctPredictions} exact /{" "}
                      {player.totalPredictions} picks
                    </p>
                  </div>
                );
              })}
            </section>
          )}

          <section className="mt-6">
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
