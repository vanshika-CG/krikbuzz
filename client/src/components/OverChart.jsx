export default function OverChart({ overs = [] }) {
  if (!overs.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-8 text-center text-sm text-slate-400">
        Overs chart will appear once deliveries are bowled.
      </div>
    );
  }

  const maxRuns = Math.max(12, ...overs.map((o) => o.runs));

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/80 p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-bold text-white">
            Manhattan — Runs Per Over
          </h4>
          <p className="text-xs text-slate-400">
            Color-coded by prediction bucket (0–5, 6–10, 11+)
          </p>
        </div>
        <div className="hidden items-center gap-3 text-[11px] text-slate-400 sm:flex">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" /> 0–5
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> 6–10
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> 11+
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Wkt
          </span>
        </div>
      </div>

      <div className="custom-scroll overflow-x-auto pb-2">
        <div className="flex h-44 min-w-max items-end gap-3 px-1 pt-6">
          {overs.map((ov) => {
            const heightPct = Math.max(8, Math.round((ov.runs / maxRuns) * 100));
            const barColor =
              ov.bucket === "11+"
                ? "from-emerald-400 to-teal-600"
                : ov.bucket === "6-10"
                ? "from-sky-400 to-blue-600"
                : "from-slate-400 to-slate-600";

            return (
              <div
                key={ov.key}
                className="group flex w-10 flex-col items-center gap-1.5"
                title={`Over ${ov.over}: ${ov.runs} runs, ${ov.wickets} wicket(s)`}
              >
                {/* Wicket markers */}
                <div className="flex min-h-[14px] items-center justify-center gap-0.5">
                  {Array.from({ length: ov.wickets }).map((_, i) => (
                    <span
                      key={i}
                      className="h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-rose-500/30"
                    />
                  ))}
                </div>

                {/* Bar container */}
                <div className="relative flex h-28 w-full items-end justify-center">
                  <div
                    className={`relative flex w-7 items-start justify-center rounded-t-lg bg-gradient-to-t ${barColor} transition-all duration-300 group-hover:brightness-110`}
                    style={{ height: `${heightPct}%` }}
                  >
                    <span className="absolute -top-5 font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                      {ov.runs}
                    </span>
                  </div>
                </div>

                <span className="font-mono text-[11px] font-semibold text-slate-400">
                  O{ov.over}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
