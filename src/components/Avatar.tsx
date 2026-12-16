import type { Resident } from "@/lib/game";

export const avatarUrl = (r: Pick<Resident, "avatar_style" | "avatar_seed" | "avatar_bg">) =>
  `/api/avatar?style=${encodeURIComponent(r.avatar_style)}&seed=${encodeURIComponent(r.avatar_seed)}&bg=${r.avatar_bg}`;

export function Avatar({
  r,
  size = 40,
  ring = false,
  className = "",
}: {
  r: Pick<Resident, "avatar_style" | "avatar_seed" | "avatar_bg" | "name">;
  size?: number;
  ring?: boolean;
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
      className={`shrink-0 rounded-[28%] bg-black/40 ${ring ? "ring-2 ring-[var(--lime)] ring-offset-2 ring-offset-[var(--ink)]" : ""} ${className}`}
      style={{ width: size, height: size, boxShadow: ring ? undefined : `0 0 0 1px #ffffff14` }}
    />
  );
}
