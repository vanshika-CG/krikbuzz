import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import TeamAvatar from "./TeamAvatar";

export default function MatchCard({ match, compact = false }) {
  const isLive = match.status === "live";
  const isScheduled = match.status === "scheduled";
  const isCancelled = match.status === "cancelled";
  const isSecondInnings = (match.innings || 1) === 2;
  const inn1 = match.innings1Score || (isSecondInnings ? null : match.score);
  const inn2 = match.innings2Score || (isSecondInnings ? match.score : null);
  const activeScore = match.score || {};
  const matchPath = `/match/${encodeURIComponent(match.matchId)}`;
  const scheduleText = match.scheduledAt
    ? new Date(match.scheduledAt).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  if (compact) {
    return (
      <Link
        to={matchPath}
        className="stadium-card group flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 transition hover:border-[#f2c96b]/45 active:scale-[0.99]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <TeamAvatar name={match.team1} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white sm:text-sm">
                {match.team1}
              </p>
              <p className="font-mono text-[10px] text-[#f2c96b] tabular-nums">
                {inn1?.runs ?? match.firstInningsRuns ?? match.totalRuns ?? 0}/
                {inn1?.wickets ?? (isSecondInnings ? "–" : match.wickets ?? 0)}
              </p>
            </div>
          </div>

          <span className="shrink-0 font-display text-[11px] font-bold tracking-widest text-[#7fa093] uppercase">
            vs
          </span>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white sm:text-sm">
                {match.team2}
              </p>
              <p className="font-mono text-[10px] text-[#98b4a8] tabular-nums">
                {isSecondInnings
                  ? `${inn2?.runs ?? 0}/${inn2?.wickets ?? 0}`
                  : isLive
                  ? "Bowling"
                  : "–"}
              </p>
            </div>
            <TeamAvatar name={match.team2} size="sm" />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pl-1">
          <div className="text-right">
            {isLive ? (
              <span className="gold-pill inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-extrabold tracking-wide uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-[#061a14]" />
                Live
              </span>
            ) : isScheduled ? (
              <span className="inline-block rounded-full bg-sky-500/20 px-2 py-0.5 text-[9px] font-bold tracking-wide text-sky-200 uppercase">
                {scheduleText || "Scheduled"}
              </span>
            ) : isCancelled ? (
              <span className="inline-block rounded-full bg-rose-500/20 px-2 py-0.5 text-[9px] font-bold tracking-wide text-rose-200 uppercase">
                Cancelled
              </span>
            ) : (
              <span className="inline-block rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold tracking-wide text-[#b7cec4] uppercase">
                Final
              </span>
            )}
            <p className="mt-0.5 font-mono text-[10px] text-[#98b4a8]">
              {activeScore.overs ?? "0.0"} ov
            </p>
          </div>
          <ChevronRight
            size={16}
            className="text-[#7fa093] transition group-hover:translate-x-0.5 group-hover:text-[#f2c96b]"
          />
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={matchPath}
      className="stadium-card group relative flex flex-col overflow-hidden rounded-3xl p-4 transition duration-200 hover:border-[#f2c96b]/45 active:scale-[0.99] sm:p-5"
    >
      {/* Top Row */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="rounded-full bg-[#061a14]/70 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#98b4a8] uppercase">
          #{match.matchId} · T{match.maxOvers || 20}
        </span>

        {isLive ? (
          <span className="gold-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#061a14]" />
            Live — Over {match.currentOver || 1}.{match.legalBallsInOver || 0}
          </span>
        ) : isScheduled ? (
          <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-sky-200 uppercase">
            {scheduleText || "Scheduled"}
          </span>
        ) : isCancelled ? (
          <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-rose-200 uppercase">
            Cancelled
          </span>
        ) : (
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#b7cec4] uppercase">
            Completed
          </span>
        )}
      </div>

      {/* Centered VS Matchup matching Reference */}
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="flex min-w-0 flex-1 flex-col items-center text-center">
          <TeamAvatar name={match.team1} size="lg" />
          <p className="mt-2 w-full truncate font-display text-lg font-extrabold text-white uppercase">
            {match.team1}
          </p>
          <p className="font-mono text-xs font-semibold text-[#f2c96b] tabular-nums">
            {inn1?.runs ?? match.firstInningsRuns ?? match.totalRuns ?? 0}/
            {inn1?.wickets ?? (isSecondInnings ? "–" : match.wickets ?? 0)}
            <span className="ml-1 text-[10px] text-[#98b4a8]">
              ({inn1?.overs ?? "0.0"})
            </span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-center px-1">
          <span className="font-display text-xs font-bold tracking-[0.2em] text-[#7fa093] uppercase">
            VS
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-center text-center">
          <TeamAvatar name={match.team2} size="lg" />
          <p className="mt-2 w-full truncate font-display text-lg font-extrabold text-white uppercase">
            {match.team2}
          </p>
          <p className="font-mono text-xs font-semibold text-[#d5e3dc] tabular-nums">
            {isSecondInnings
              ? `${inn2?.runs ?? 0}/${inn2?.wickets ?? 0}`
              : isLive
              ? "Yet to bat"
              : "–"}
            {isSecondInnings && (
              <span className="ml-1 text-[10px] text-[#98b4a8]">
                ({inn2?.overs ?? "0.0"})
              </span>
            )}
          </p>
        </div>
      </div>

      {/* 3-Column Divider Stats Row matching Reference Odds Strip */}
      <div className="mt-4 grid grid-cols-3 divide-x divide-[#72b296]/20 rounded-2xl bg-[#061a14]/55 py-2.5 text-center">
        <div>
          <p className="text-[10px] font-medium text-[#87a699]">Run Rate</p>
          <p className="mt-0.5 font-score text-lg font-extrabold text-white tabular-nums">
            {Number(activeScore.runRate || 0).toFixed(2)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-medium text-[#87a699]">Innings</p>
          <p className="mt-0.5 font-score text-lg font-extrabold text-[#f2c96b]">
            {match.innings || 1} / 2
          </p>
        </div>
        <div>
          <p className="text-[10px] font-medium text-[#87a699]">
            {isSecondInnings && match.requiredRuns !== null ? "Need" : "Overs"}
          </p>
          <p className="mt-0.5 font-score text-lg font-extrabold text-white tabular-nums">
            {isSecondInnings && match.requiredRuns !== null
              ? `${match.requiredRuns}r`
              : `${activeScore.overs ?? "0.0"}`}
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] text-[#98b4a8]">
        <span className="truncate">
          {match.result ? (
            <strong className={`font-semibold ${isCancelled ? "text-rose-200" : "text-[#f2c96b]"}`}>
              {match.result}
            </strong>
          ) : isScheduled ? (
            <>Starts {scheduleText}{match.venue ? ` · ${match.venue}` : ""}</>
          ) : isSecondInnings && match.ballsRemaining !== null ? (
            <>Target {match.target} · {match.ballsRemaining} balls left</>
          ) : isLive ? (
            <>• Live commentary & predictions open</>
          ) : (
            <>Match completed</>
          )}
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#f2c96b] transition group-hover:translate-x-0.5">
          Open
          <ChevronRight size={14} />
        </span>
      </div>
    </Link>
  );
}
