import { getTeamMeta } from "../utils/cricket";

export default function TeamAvatar({ name, size = "md", className = "" }) {
  const meta = getTeamMeta(name);
  const sizes = {
    xs: "h-7 w-7 text-[10px]",
    sm: "h-9 w-9 text-[11px]",
    md: "h-11 w-11 text-xs",
    lg: "h-13 w-13 text-sm sm:h-15 sm:w-15 sm:text-base",
  };

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-display font-extrabold tracking-wider text-white shadow-lg ring-2 ring-[#f2c96b]/35 ${meta.gradient} ${sizes[size] || sizes.md} ${className}`}
      title={name}
    >
      {meta.code}
    </div>
  );
}
