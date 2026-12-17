import { titleById } from "@/lib/roles";
import type { Resident } from "@/lib/game";

/** House roles as chips. Access level shows only when it adds something the roles don't say. */
export function RoleChips({ r, compact = false, className = "" }: { r: Pick<Resident, "role" | "titles">; compact?: boolean; className?: string }) {
  const titles = (r.titles ?? []).map(titleById).filter((t) => !!t);
  const showAccess = r.role === "admin" || (r.role === "steward" && !titles.length);
  if (!titles.length && !showAccess) return null;
  return (
    <span className={`flex flex-wrap gap-1 ${className}`}>
      {titles.map((t) => (
        <span key={t.id} title={t.blurb} className="chip border-amber/40 bg-amber/10 text-[11px] text-amber">
          {t.emoji}{compact ? "" : ` ${t.label}`}
          {compact && <span className="sr-only"> {t.label}</span>}
        </span>
      ))}
      {showAccess && <span className="chip text-[11px] text-pink">{r.role}</span>}
    </span>
  );
}
