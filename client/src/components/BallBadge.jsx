import { getBallDisplay } from "../utils/cricket";

const TONE_CLASSES = {
  dot: "bg-slate-800/90 text-slate-300 border-slate-700/80",
  run: "bg-slate-700/75 text-white border-slate-600/80",
  four: "bg-sky-500/20 text-sky-300 border-sky-400/50 shadow-[0_0_12px_rgba(56,189,248,0.2)]",
  six: "bg-emerald-500/25 text-emerald-300 border-emerald-400/60 shadow-[0_0_14px_rgba(16,185,129,0.28)]",
  wicket:
    "bg-rose-500/25 text-rose-300 border-rose-400/70 shadow-[0_0_14px_rgba(244,63,94,0.3)]",
  extra: "bg-amber-500/20 text-amber-300 border-amber-400/50",
};

export default function BallBadge({ ball, size = "md", animate = false }) {
  const { label, tone } = getBallDisplay(ball);
  const sizeClass =
    size === "sm"
      ? "h-7 min-w-7 px-1.5 text-[11px]"
      : size === "lg"
      ? "h-11 min-w-11 px-2.5 text-sm"
      : "h-9 min-w-9 px-2 text-xs";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-mono font-bold tabular-nums ${TONE_CLASSES[tone]} ${sizeClass} ${animate ? "animate-pop-in" : ""}`}
      title={
        ball?.wicket
          ? `Over ${ball.over}.${ball.ball} — Wicket!`
          : `Over ${ball.over}.${ball.ball} — ${ball.runs ?? 0} run(s)`
      }
    >
      {label}
    </span>
  );
}
