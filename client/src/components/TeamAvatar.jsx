import { getTeamMeta } from "../utils/cricket";

export default function TeamAvatar({ name, size = "md", className = "" }) {
  const meta = getTeamMeta(name);
  const sizes = {
    sm: "h-8 w-8 text-[10px]",
    md: "h-11 w-11 text-xs",
    lg: "h-14 w-14 text-sm",
  };

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-display font-bold tracking-wider text-white shadow-lg ring-1 ${meta.gradient} ${meta.ring} ${sizes[size] || sizes.md} ${className}`}
      title={name}
    >
      {meta.code}
    </div>
  );
}
