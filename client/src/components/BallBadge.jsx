import { getBallDisplay } from "../utils/cricket";

const TONE_CLASSES = {
  dot: "bg-[#0d2d23] text-[#a5c2b6] border-[#72b296]/25",
  run: "bg-[#154233] text-white border-[#72b296]/40",
  four: "bg-sky-500/20 text-sky-200 border-sky-400/55",
  six: "bg-[#f2c96b]/20 text-[#f5d88f] border-[#f2c96b]/65",
  wicket: "bg-rose-500/25 text-rose-200 border-rose-400/75",
  extra: "bg-amber-500/20 text-amber-200 border-amber-400/55",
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
