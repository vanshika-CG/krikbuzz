export default function OverChart({ overs = [] }) {
  if (!overs.length) {
    return (
      <div className="stadium-subcard rounded-2xl border-dashed p-8 text-center text-sm text-[#98b4a8]">
        Overs chart will appear once deliveries are bowled.
      </div>
    );
  }

  const maxRuns = Math.max(12, ...overs.map((o) => o.runs));

  return (
    <div className="stadium-card rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-xl font-extrabold text-white uppercase">
            Runs Per Over
          </h4>
          <p className="text-[11px] text-[#98b4a8]">
            Colored by prediction bucket
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-[10px] text-[#a5c2b6]">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-[#2e6b56]" /> 0–5
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-sky-400" /> 6–10
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-[#f2c96b]" /> 11+
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> W
          </span>
        </div>
      </div>

      <div className="custom-scroll overflow-x-auto pb-1">
        <div className="flex h-40 min-w-max items-end gap-2.5 px-1 pt-5 sm:gap-3">
          {overs.map((ov) => {
            const heightPct = Math.max(8, Math.round((ov.runs / maxRuns) * 100));
            const barColor =
              ov.bucket === "11+"
                ? "from-[#eabf58] to-[#f7e0a0]"
                : ov.bucket === "6-10"
                ? "from-sky-500 to-sky-300"
                : "from-[#1e5240] to-[#348066]";

            return (
              <div
                key={ov.key}
                className="group flex w-9 flex-col items-center gap-1 sm:w-10"
                title={`Over ${ov.over}: ${ov.runs} runs, ${ov.wickets} wicket(s)`}
              >
                <div className="flex min-h-[12px] items-center justify-center gap-0.5">
                  {Array.from({ length: ov.wickets }).map((_, i) => (
                    <span
                      key={i}
                      className="h-2 w-2 rounded-full bg-rose-500 ring-2 ring-rose-500/30"
                    />
                  ))}
                </div>

                <div className="relative flex h-24 w-full items-end justify-center">
                  <div
                    className={`relative flex w-6 items-start justify-center rounded-t-md bg-gradient-to-t sm:w-7 ${barColor}`}
                    style={{ height: `${heightPct}%` }}
                  >
                    <span className="absolute -top-4.5 font-mono text-[10px] font-bold text-[#e6f1ec] tabular-nums">
                      {ov.runs}
                    </span>
                  </div>
                </div>

                <span className="font-mono text-[10px] font-semibold text-[#98b4a8]">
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
