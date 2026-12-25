import { Trophy, Target, Award } from "lucide-react";

export default function LeaderboardTable({
  leaderboard = [],
  currentUserId = "",
  compact = false,
}) {
  if (!leaderboard.length) {
    return (
      <div className="stadium-subcard rounded-2xl border-dashed px-4 py-8 text-center">
        <Trophy size={24} className="mx-auto mb-2 text-[#5c7c6f]" />
        <p className="text-sm font-medium text-[#d5e3dc]">
          No scored predictions yet
        </p>
        <p className="mt-1 text-xs text-[#87a699]">
          Points appear automatically after each over.
        </p>
      </div>
    );
  }

  const getRankStyle = (idx) => {
    if (idx === 0) return "bg-[#f2c96b]/20 text-[#f5d88f] border-[#f2c96b]/55";
    if (idx === 1) return "bg-white/15 text-white border-white/35";
    if (idx === 2) return "bg-amber-600/25 text-amber-200 border-amber-500/45";
    return "bg-[#113429] text-[#98b4a8] border-[#72b296]/25";
  };

  if (compact) {
    return (
      <div className="space-y-2">
        {leaderboard.slice(0, 8).map((entry, idx) => {
          const isMe =
            currentUserId && String(entry.userId) === String(currentUserId);
          return (
            <div
              key={entry.userId || idx}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm ${
                isMe
                  ? "border-[#f2c96b]/45 bg-[#f2c96b]/10"
                  : "border-[#72b296]/15 bg-[#061a14]/60"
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
                <span className="truncate font-medium text-white">
                  {entry.name}
                  {isMe && (
                    <span className="ml-1.5 text-[10px] font-bold text-[#f2c96b] uppercase">
                      You
                    </span>
                  )}
                </span>
              </div>
              <span className="shrink-0 font-mono text-sm font-bold text-[#f2c96b] tabular-nums">
                {entry.totalPoints}
                <span className="ml-1 font-sans text-[10px] font-normal text-[#87a699]">
                  pts
                </span>
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="stadium-card overflow-hidden rounded-3xl">
      {/* Mobile stacked rows */}
      <div className="divide-y divide-[#72b296]/12 sm:hidden">
        {leaderboard.map((entry, idx) => {
          const accuracy =
            entry.totalPredictions > 0
              ? Math.round((entry.correctPredictions / entry.totalPredictions) * 100)
              : 0;
          const isMe =
            currentUserId && String(entry.userId) === String(currentUserId);

          return (
            <div
              key={entry.userId || idx}
              className={`flex items-center justify-between gap-3 px-4 py-3 ${
                isMe ? "bg-[#f2c96b]/10" : ""
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold ${getRankStyle(
                    idx
                  )}`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {entry.name}
                    {isMe && (
                      <span className="ml-1.5 text-[10px] font-bold text-[#f2c96b] uppercase">
                        You
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#98b4a8]">
                    {entry.correctPredictions}/{entry.totalPredictions} exact · {accuracy}%
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-score text-2xl font-extrabold text-[#f2c96b]">
                {entry.totalPoints}
              </span>
            </div>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead>
            <tr className="border-b border-[#72b296]/15 bg-[#061a14]/65 text-[11px] font-semibold tracking-wider text-[#98b4a8] uppercase">
              <th className="px-5 py-3.5">Rank</th>
              <th className="px-5 py-3.5">Fan</th>
              <th className="px-5 py-3.5 text-center">
                <span className="inline-flex items-center gap-1">
                  <Target size={13} /> Exact
                </span>
              </th>
              <th className="px-5 py-3.5 text-center">Picks</th>
              <th className="px-5 py-3.5 text-center">Accuracy</th>
              <th className="px-5 py-3.5 text-right">
                <span className="inline-flex items-center gap-1">
                  <Award size={13} /> Points
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#72b296]/12">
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
                    isMe ? "bg-[#f2c96b]/10" : "hover:bg-white/[0.03]"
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
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#154233] text-xs font-bold text-[#f2c96b]">
                        {(entry.name || "F").slice(0, 1).toUpperCase()}
                      </span>
                      <p className="font-semibold text-white">
                        {entry.name}
                        {isMe && (
                          <span className="ml-2 rounded-full bg-[#f2c96b]/20 px-2 py-0.5 text-[10px] font-bold text-[#f2c96b] uppercase">
                            You
                          </span>
                        )}
                      </p>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono text-[#e4efe9] tabular-nums">
                    {entry.correctPredictions}
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono text-[#98b4a8] tabular-nums">
                    {entry.totalPredictions}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className="rounded-full bg-[#154233] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#c5e2d5] tabular-nums">
                      {accuracy}%
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right font-score text-xl font-extrabold text-[#f2c96b]">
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
