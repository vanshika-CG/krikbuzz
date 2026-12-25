import { Link } from "react-router-dom";
import { ChevronRight, CheckCircle2, Flame } from "lucide-react";
import TeamAvatar from "./TeamAvatar";

export default function MatchCard({ match }) {
  const isLive = match.status === "live";
  const isSecondInnings = (match.innings || 1) === 2;
  const inn1 = match.innings1Score || (isSecondInnings ? null : match.score);
  const inn2 = match.innings2Score || (isSecondInnings ? match.score : null);
  const activeScore = match.score || {};
  const matchPath = `/match/${encodeURIComponent(match.matchId)}`;

  return (
    <Link
      to={matchPath}
      className="surface-card group relative flex flex-col overflow-hidden rounded-2xl p-4 transition duration-200 active:scale-[0.99] sm:p-5 md:hover:-translate-y-0.5 md:hover:border-emerald-400/45"
    >
      {isLive && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 opacity-85" />
      )}

      {/* Meta Row */}
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-[11px]">
          <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono font-semibold text-slate-300 uppercase">
            {match.matchId}
          </span>
          <span className="truncate text-slate-400">
            T{match.maxOvers || 20} · Inn {match.innings || 1}
          </span>
        </div>

        {isLive ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-rose-300">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-rose-500" />
            </span>
            LIVE
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-300">
            <CheckCircle2 size={11} />
            FINAL
          </span>
        )}
      </div>

      {/* Teams & Scores */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <TeamAvatar name={match.team1} size="sm" />
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold text-white">
                {match.team1}
              </p>
              <p className="text-[11px] text-slate-400">
                {!isSecondInnings && isLive ? (
                  <span className="font-medium text-emerald-400">Batting</span>
                ) : (
                  "1st inn"
                )}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-score text-xl leading-none font-bold text-white sm:text-2xl">
              {inn1?.runs ?? match.firstInningsRuns ?? match.totalRuns ?? 0}
              <span className="text-slate-500">/</span>
              {inn1?.wickets ?? (isSecondInnings ? "–" : match.wickets ?? 0)}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
              {inn1?.overs ?? "0.0"} ov
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <TeamAvatar name={match.team2} size="sm" />
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold text-slate-200">
                {match.team2}
              </p>
              <p className="text-[11px] text-slate-400">
                {isSecondInnings && isLive ? (
                  <span className="font-medium text-emerald-400">
                    Target {match.target}
                  </span>
                ) : isSecondInnings ? (
                  "2nd inn"
                ) : (
                  "Yet to bat"
                )}
              </p>
            </div>
          </div>

          {isSecondInnings ? (
            <div className="text-right">
              <p className="font-score text-xl leading-none font-bold text-white sm:text-2xl">
                {inn2?.runs ?? 0}
                <span className="text-slate-500">/</span>
                {inn2?.wickets ?? 0}
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                {inn2?.overs ?? "0.0"} ov
              </p>
            </div>
          ) : (
            <span className="rounded-lg bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-400">
              RR{" "}
              <span className="text-emerald-300 tabular-nums">
                {Number(activeScore.runRate || 0).toFixed(2)}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-xs">
        <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-slate-300">
          {match.result ? (
            <>
              <Flame size={13} className="shrink-0 text-amber-400" />
              <span className="truncate font-medium text-amber-200">
                {match.result}
              </span>
            </>
          ) : isSecondInnings && match.requiredRuns !== null ? (
            <span className="truncate font-medium text-sky-200">
              Need {match.requiredRuns} in {match.ballsRemaining}b
            </span>
          ) : isLive ? (
            <span className="truncate text-slate-300">
              Over {match.currentOver || 1} live · Tap to follow
            </span>
          ) : (
            "Match completed"
          )}
        </span>

        <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-emerald-400 transition group-hover:translate-x-0.5">
          Centre
          <ChevronRight size={15} />
        </span>
      </div>
    </Link>
  );
}
