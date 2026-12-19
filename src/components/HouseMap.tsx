"use client";
import { haptic } from "@/lib/native";
import { useState } from "react";
import Link from "next/link";
import { isOverdue, questXp, ZONES, type Project, type Quest, type Resident } from "@/lib/game";
import { Avatar } from "./Avatar";
import { Modal, NewQuestButton } from "./NewQuest";
import { QuestCard } from "./QuestCard";

type Zone = (typeof ZONES)[number];
const pri = { urgent: 0, high: 1, normal: 2, low: 3 } as const;

// The game field: the house as a 6x4 board. Each room glows by what needs doing in it; tap one to open it.
export function HouseMap({
  quests,
  residents,
  projects = [],
  meId,
  suggestion = null,
}: {
  quests: Quest[];
  residents: Resident[];
  projects?: Project[];
  meId?: string;
  suggestion?: { name: string; reason: string } | null;
}) {
  const [room, setRoom] = useState<Zone | null>(null);
  const open = quests.filter((q) => q.status !== "done");
  const byZone = (id: string) => open.filter((q) => q.zone === id);
  // The Entropy Beast lives in the room with the most urgent/overdue XP.
  const lair = ZONES.map((z) => ({ id: z.id, hp: byZone(z.id).filter((q) => q.priority === "urgent" || isOverdue(q)).reduce((s, q) => s + questXp(q), 0) }))
    .filter((z) => z.hp > 0)
    .sort((a, b) => b.hp - a.hp)[0]?.id;

  const inRoom = room ? byZone(room.id).sort((a, b) => pri[a.priority] - pri[b.priority] || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")) : [];
  const doneHere = room ? quests.filter((q) => q.zone === room.id && q.status === "done").length : 0;
  const active = residents.filter((r) => r.active);

  return (
    <>
      <div className="grid aspect-[6/5.4] grid-cols-6 grid-rows-4 gap-1.5 sm:aspect-[6/4.4] sm:gap-2">
        {ZONES.map((z) => {
          const qs = byZone(z.id);
          const urgent = qs.some((q) => q.priority === "urgent");
          const late = qs.some(isOverdue);
          const high = qs.some((q) => q.priority === "high");
          const color = urgent || late ? "var(--red)" : high ? "var(--amber)" : qs.length ? "var(--cyan)" : "var(--lime)";
          const workers = [...new Set(qs.filter((q) => q.status === "doing" && q.assignee_id).map((q) => q.assignee_id!))]
            .map((id) => residents.find((r) => r.id === id))
            .filter(Boolean) as Resident[];
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => {
                haptic();
                setRoom(z);
              }}
              aria-label={`${z.name}: ${qs.length ? `${qs.length} open` : "all clear"}`}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-[4px] border-[1.5px] p-1.5 text-left transition-transform duration-75 active:translate-x-[2px] active:translate-y-[2px] sm:p-2.5 ${urgent || late ? "room-alert" : ""}`}
              style={{
                gridColumn: `${z.x + 1} / span ${z.w}`,
                gridRow: `${z.y + 1} / span ${z.h}`,
                borderColor: `color-mix(in oklab, var(--text) 70%, transparent)`,
                background: `color-mix(in oklab, ${color} 13%, var(--panel))`,
                boxShadow: `2px 2px 0 color-mix(in oklab, ${color} 55%, transparent)`,
              }}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="text-lg transition group-hover:scale-125 sm:text-2xl">{z.emoji}</span>
                {qs.length > 0 ? (
                  <span className="pixel rounded-[3px] border border-text/70 px-1.5 text-[10px] font-bold text-[#1c1712] sm:text-xs" style={{ background: color }}>
                    {qs.length}
                  </span>
                ) : (
                  <span className="twinkle text-[10px] text-lime" aria-hidden>✦</span>
                )}
              </div>
              {lair === z.id && (
                <span className="beast pointer-events-none absolute bottom-1 right-1 text-xl drop-shadow-[0_0_8px_var(--red)] sm:bottom-2 sm:right-2 sm:text-3xl" aria-hidden>
                  👾
                </span>
              )}
              <div className="min-w-0">
                <div className="mb-0.5 flex -space-x-2">
                  {workers.slice(0, 3).map((r) => (
                    <Avatar key={r.id} r={r} size={18} className="animate-float" />
                  ))}
                </div>
                <p className="pixel truncate text-[9px] sm:text-[11px]">
                  <span className="sm:hidden">{z.short}</span>
                  <span className="hidden sm:inline">{z.name}</span>
                </p>
                <p className="hidden truncate text-[10px] text-muted sm:block">{qs.length ? `${qs.length} open${late ? " · overdue!" : ""}` : "all clear ✓"}</p>
              </div>
            </button>
          );
        })}
      </div>

      <Modal open={!!room} onClose={() => setRoom(null)} title={room ? `${room.emoji} ${room.name}` : ""}>
        {room && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-line bg-text/5 py-2">
                <p className="text-lg font-bold">{inRoom.length}</p>
                <p className="text-[10px] uppercase tracking-wider text-muted">open</p>
              </div>
              <div className="rounded-xl border border-line bg-text/5 py-2">
                <p className="text-lg font-bold text-red">{inRoom.filter((q) => q.priority === "urgent" || isOverdue(q)).length}</p>
                <p className="text-[10px] uppercase tracking-wider text-muted">urgent / late</p>
              </div>
              <div className="rounded-xl border border-line bg-text/5 py-2">
                <p className="text-lg font-bold text-lime">{doneHere}</p>
                <p className="text-[10px] uppercase tracking-wider text-muted">done</p>
              </div>
            </div>
            {inRoom.length ? (
              <div className="space-y-2.5">
                {inRoom.slice(0, 12).map((q) => (
                  <QuestCard
                    key={q.id}
                    q={q}
                    assignee={residents.find((r) => r.id === q.assignee_id)}
                    project={projects.find((p) => p.id === q.project_id)}
                    meId={meId ?? ""}
                    actions={!!meId}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-lime/30 bg-lime/10 p-4 text-center text-sm">All clear in here. ✦ The room thanks you.</p>
            )}
            <div className="flex gap-2">
              <Link href={`/rooms/${room.id}`} onClick={() => setRoom(null)} className="btn flex-1">
                Room page →
              </Link>
              {meId && (
                <NewQuestButton residents={active} projects={projects} suggestion={suggestion} defaults={{ zone: room.id }} className="btn btn-primary flex-1">
                  + Quest here
                </NewQuestButton>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
