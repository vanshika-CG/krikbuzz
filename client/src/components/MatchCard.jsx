import { Link } from "react-router-dom";
import { ChevronRight, Radio, CheckCircle2, Flame } from "lucide-react";
import TeamAvatar from "./TeamAvatar";

export default function MatchCard({ match }) {
  const score = match.score || {};
  const isLive = match.status === "live";
  const runs = score.runs ?? match.totalRuns ?? 0;
  const wickets = score.wickets ?? match.wickets ?? 0;
  const overs = score.overs ?? "0.0";
  const runRate = score.runRate ?? 0;
  const matchPath = `/match/${encodeURIComponent(match.matchId)}`;

  return (
    <Link
      to={matchPath}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0d1526]/90 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-[0_12px_40px_-15px_rgba(16,185,129,0.28)]"
    >
      {/* Subtle Top Glow for Live Matches */}
      {isLive && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent" />
      )}

      {/* Header */}
      <div className="mb-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300 uppercase">
            #{match.matchId}
          </span>
          <span className="text-xs text-slate-400">
            Innings {match.innings || 1}
          </span>
        </div>

        {isLive ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-rose-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
            </span>
            LIVE
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-slate-300">
            <CheckCircle2 size={12} />
            COMPLETED
          </span>
        )}
      </div>

      {/* Teams & Score */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <TeamAvatar name={match.team1} size="md" />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-white">
                {match.team1}
              </p>
              <p className="text-[11px] font-medium text-emerald-400">
                {isLive ? "Batting" : "1st Innings"}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="font-score text-3xl font-bold leading-none text-white">
              {runs}
              <span className="text-slate-400">/</span>
              {wickets}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
              {overs} ov
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <TeamAvatar name={match.team2} size="md" />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-slate-200">
                {match.team2}
              </p>
              <p className="text-[11px] text-slate-500">
                {isLive ? "Bowling" : "Completed"}
              </p>
            </div>
          </div>

          <span className="rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1 font-mono text-xs font-semibold text-slate-400">
            CRR{" "}
            <span className="text-emerald-300 tabular-nums">
              {Number(runRate).toFixed(2)}
            </span>
          </span>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-5 flex items-center justify-between border-t border-slate-800/80 pt-3.5 text-xs">
        <span className="inline-flex items-center gap-1.5 text-slate-400">
          {isLive ? (
            <>
              <Radio size={13} className="text-emerald-400" />
              Over {match.currentOver || 1} in play
            </>
          ) : (
            <>
              <Flame size={13} className="text-amber-400" />
              Final summary ready
            </>
          )}
        </span>

        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-300">
          Match Centre
          <ChevronRight size={15} />
        </span>
      </div>
    </Link>
  );
}
