"use client";
import Link from "next/link";
import { CalendarClock, Repeat, ChevronLeft, ChevronRight } from "lucide-react";
import { categoryById, isOverdue, priorityById, questXp, relDue, STATUSES, zoneById, type Project, type Quest, type QuestStatus, type Resident } from "@/lib/game";
import { avatarUrl } from "./Avatar";

export function QuestCardClient({ q, assignee, project, onMove }: { q: Quest; assignee?: Resident; project?: Project; meId: string; onMove: (s: QuestStatus) => void }) {
  const pr = priorityById(q.priority);
  const z = zoneById(q.zone);
  const i = STATUSES.findIndex((s) => s.id === q.status);
  return (
    <div className={`card card-hover relative p-3 ${q.status === "done" ? "opacity-60" : ""}`} style={{ borderLeft: `3px solid ${pr.color}` }}>
      {q.priority === "urgent" && q.status !== "done" && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red animate-pulse-ring" />}
      <Link href={`/quests/${q.id}`} className="block" draggable={false}>
        <p className={`text-sm font-semibold leading-snug ${q.status === "done" ? "line-through" : ""}`}>
          <span className="mr-1">{categoryById(q.category).emoji}</span>
          {q.title}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip">{z.emoji} {z.name}</span>
          <span className="chip text-lime">+{questXp(q)}</span>
          {q.due_date && <span className={`chip ${isOverdue(q) ? "border-red/50 text-red" : ""}`}><CalendarClock size={11} />{relDue(q.due_date)}</span>}
          {q.recurrence !== "none" && <span className="chip text-cyan"><Repeat size={11} /></span>}
          {project && <span className="chip" style={{ color: project.color }}>{project.emoji}</span>}
        </div>
      </Link>
      <div className="mt-2.5 flex items-center justify-between">
        {assignee ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl(assignee)} alt={assignee.name} title={assignee.name} className="h-6 w-6 rounded-[28%]" />
        ) : (
          <span className="text-[11px] text-amber">Up for grabs</span>
        )}
        <div className="flex gap-1">
          <button className="btn btn-sm px-1.5" disabled={i === 0} onClick={() => onMove(STATUSES[i - 1].id)} aria-label="Move back"><ChevronLeft size={14} /></button>
          {i < STATUSES.length - 1 && (
            <button className={`btn btn-sm px-1.5 ${STATUSES[i + 1].id === "done" ? "max-md:border-transparent max-md:bg-lime max-md:text-ink" : ""}`} onClick={() => onMove(STATUSES[i + 1].id)} aria-label="Move forward">
              <span className="pl-1 text-xs md:hidden">{STATUSES[i + 1].emoji} {STATUSES[i + 1].label}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
