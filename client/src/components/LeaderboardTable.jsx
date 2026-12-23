import { Trophy, Target, Award } from "lucide-react";

export default function LeaderboardTable({
  leaderboard = [],
  currentUserId = "",
  compact = false,
}) {
  if (!leaderboard.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-8 text-center">
        <Trophy size={26} className="mx-auto mb-2.5 text-slate-600" />
        <p className="text-sm font-medium text-slate-300">
          No scored predictions yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Points appear automatically as each predicted over finishes.
        </p>
      </div>
    );
  }

  const getRankStyle = (idx) => {
    if (idx === 0)
      return "bg-amber-400/20 text-amber-300 border-amber-400/40";
    if (idx === 1)
      return "bg-slate-300/20 text-slate-200 border-slate-300/40";
    if (idx === 2)
      return "bg-orange-400/20 text-orange-300 border-orange-400/40";
    return "bg-slate-800/80 text-slate-400 border-slate-700/70";
  };

  if (compact) {
    return (
      <div className="space-y-2">
        {leaderboard.slice(0, 8).map((entry, idx) => {
          const isMe = currentUserId && String(entry.userId) === String(currentUserId);
          return (
            <div
              key={entry.userId || idx}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition ${
                isMe
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-slate-800/80 bg-slate-950/40"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-bold ${getRankStyle(
                    idx
                  )}`}
                >
                  {idx + 1}
                </span>
                <span className="truncate font-medium text-slate-100">
                  {entry.name}
                  {isMe && (
                    <span className="ml-1.5 text-[10px] font-bold text-emerald-400 uppercase">
                      You
                    </span>
                  )}
                </span>
              </div>
              <div className="shrink-0 text-right">
                <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                  {entry.totalPoints}
                </span>
                <span className="ml-1 text-[10px] text-slate-500">pts</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0d1526]/85">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800/90 bg-slate-950/50 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              <th className="px-5 py-3.5">Rank</th>
              <th className="px-5 py-3.5">Fan</th>
              <th className="px-5 py-3.5 text-center">
                <span className="inline-flex items-center gap-1">
                  <Target size={13} /> Exact
                </span>
              </th>
              <th className="px-5 py-3.5 text-center">Predictions</th>
              <th className="px-5 py-3.5 text-center">Accuracy</th>
              <th className="px-5 py-3.5 text-right">
                <span className="inline-flex items-center gap-1">
                  <Award size={13} /> Points
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {leaderboard.map((entry, idx) => {
              const accuracy =
                entry.totalPredictions > 0
                  ? Math.round(
                      (entry.correctPredictions / entry.totalPredictions) * 100
                    )
                  : 0;
              const isMe =
                currentUserId && String(entry.userId) === String(currentUserId);

              return (
                <tr
                  key={entry.userId || idx}
                  className={`transition ${
                    isMe
                      ? "bg-emerald-500/10"
                      : "hover:bg-slate-800/35"
                  }`}
                >
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-bold ${getRankStyle(
                        idx
                      )}`}
                    >
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 text-xs font-bold text-slate-200">
                        {(entry.name || "F").slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-semibold text-white">
                          {entry.name}
                          {isMe && (
                            <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                              You
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono text-slate-200 tabular-nums">
                    {entry.correctPredictions}
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono text-slate-400 tabular-nums">
                    {entry.totalPredictions}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-xs font-semibold text-sky-300 tabular-nums">
                      {accuracy}%
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right font-display text-lg font-bold text-emerald-300 tabular-nums">
                    {entry.totalPoints}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
