import Link from "next/link";
import { isOverdue, ZONES, type Quest, type Resident } from "@/lib/game";
import { Avatar } from "./Avatar";

// The game field: the house as a 6x4 board. Each room glows by what needs doing in it.
export function HouseMap({ quests, residents }: { quests: Quest[]; residents: Resident[] }) {
  const open = quests.filter((q) => q.status !== "done");
  return (
    <div className="grid aspect-[6/5.4] grid-cols-6 grid-rows-4 gap-1.5 sm:aspect-[6/4.4] sm:gap-2">
      {ZONES.map((z) => {
        const qs = open.filter((q) => q.zone === z.id);
        const urgent = qs.some((q) => q.priority === "urgent");
        const late = qs.some(isOverdue);
        const high = qs.some((q) => q.priority === "high");
        const color = urgent || late ? "var(--red)" : high ? "var(--amber)" : qs.length ? "var(--cyan)" : "var(--lime)";
        const workers = [...new Set(qs.filter((q) => q.status === "doing" && q.assignee_id).map((q) => q.assignee_id!))]
          .map((id) => residents.find((r) => r.id === id))
          .filter(Boolean) as Resident[];
        return (
          <Link
            key={z.id}
            href={`/quests?zone=${z.id}`}
            aria-label={`${z.name}: ${qs.length ? `${qs.length} open` : "all clear"}`}
            className="group relative flex flex-col justify-between overflow-hidden rounded-xl border p-1.5 transition hover:-translate-y-0.5 active:scale-95 sm:rounded-2xl sm:p-2.5"
            style={{
              gridColumn: `${z.x + 1} / span ${z.w}`,
              gridRow: `${z.y + 1} / span ${z.h}`,
              borderColor: `color-mix(in oklab, ${color} 45%, transparent)`,
              background: `linear-gradient(160deg, color-mix(in oklab, ${color} 16%, transparent), #ffffff05 70%)`,
              boxShadow: urgent || late ? `inset 0 0 30px -10px ${color}` : undefined,
            }}
          >
            <div className="flex items-start justify-between gap-1">
              <span className="text-lg transition group-hover:scale-125 sm:text-2xl">{z.emoji}</span>
              {qs.length > 0 && (
                <span className="pixel rounded-md px-1.5 text-[10px] font-bold text-ink sm:text-xs" style={{ background: color }}>
                  {qs.length}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="mb-0.5 flex -space-x-2">
                {workers.slice(0, 3).map((r) => (
                  <Avatar key={r.id} r={r} size={18} className="animate-float" />
                ))}
              </div>
              <p className="truncate text-[9px] font-bold uppercase tracking-wide sm:text-[11px]">
                <span className="sm:hidden">{z.short}</span>
                <span className="hidden sm:inline">{z.name}</span>
              </p>
              <p className="hidden truncate text-[10px] text-muted sm:block">{qs.length ? `${qs.length} open${late ? " · overdue!" : ""}` : "all clear ✓"}</p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
