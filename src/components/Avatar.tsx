import type { Resident } from "@/lib/game";
import { printOf } from "@/lib/theme";

export const avatarUrl = (r: Pick<Resident, "avatar_style" | "avatar_seed" | "avatar_bg">) =>
  `/api/avatar?style=${encodeURIComponent(r.avatar_style)}&seed=${encodeURIComponent(r.avatar_seed)}&bg=${printOf(r.avatar_bg).slice(1)}`;

export function Avatar({
  r,
  size = 40,
  ring = false,
  fill = false,
  className = "",
}: {
  r: Pick<Resident, "avatar_style" | "avatar_seed" | "avatar_bg" | "name">;
  size?: number;
  ring?: boolean;
  /** Take the width of the frame it sits in. */
  fill?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={avatarUrl(r)}
      alt={r.name}
      title={r.name}
      width={size}
      height={size}
      loading="lazy"
      className={`photo shrink-0 ${fill ? "aspect-square w-full !rounded-[2px]" : ""} ${ring ? "ring-2 ring-[var(--lime)] ring-offset-2 ring-offset-[var(--ink)]" : ""} ${className}`}
      style={fill ? undefined : { width: size, height: size }}
    />
  );
}
