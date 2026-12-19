import Link from "next/link";
import { inkOf } from "@/lib/theme";
import { Repeat, CalendarClock } from "lucide-react";
import { categoryById, isOverdue, priorityById, questXp, relDue, zoneById, type Project, type Quest, type Resident } from "@/lib/game";
import { Avatar } from "./Avatar";
import { QuestActions } from "./QuestActions";

export function QuestCard({ q, assignee, project, meId, actions = true }: { q: Quest; assignee?: Resident; project?: Project; meId: string; actions?: boolean }) {
  const pr = priorityById(q.priority);
  const late = isOverdue(q);
  const z = zoneById(q.zone);
  return (
    <div
      className={`card card-hover group relative overflow-hidden p-3 ${q.status === "done" ? "opacity-60" : ""}`}
      style={{ borderLeft: `5px solid ${pr.color}` }}
    >
      {q.priority === "urgent" && q.status !== "done" && <span className="stamp absolute right-2 top-2 !text-[9px] text-red">Urgent</span>}
      <Link href={`/quests/${q.id}`} className="block">
        <div className="flex items-start gap-2">
          <span className="text-lg leading-none" title={categoryById(q.category).label}>{categoryById(q.category).emoji}</span>
          <p className={`flex-1 text-[15px] font-semibold leading-snug ${q.priority === "urgent" && q.status !== "done" ? "pr-16" : ""} ${q.status === "done" ? "line-through" : ""}`}>{q.title}</p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="chip">{z.emoji} {z.name}</span>
          <span className="chip text-lime">+{questXp(q)} XP</span>
          {q.due_date && (
            <span className={`chip ${late ? "border-red/50 text-red" : ""}`}><CalendarClock size={11} /> {relDue(q.due_date)}</span>
          )}
          {q.recurrence !== "none" && <span className="chip text-cyan"><Repeat size={11} /> {q.recurrence}</span>}
          {project && <span className="chip" style={{ color: inkOf(project.color) }}>{project.emoji} {project.title}</span>}
        </div>
      </Link>
      <div className="mt-3 flex items-center justify-between gap-2">
        {assignee ? (
          <Link href={`/residents/${assignee.handle}`} className="flex items-center gap-1.5 text-xs text-muted hover:text-text">
            <Avatar r={assignee} size={22} /> {assignee.name.split(" ")[0]}
          </Link>
        ) : (
          <span className="text-xs text-amber">Up for grabs</span>
        )}
        {actions && <QuestActions id={q.id} mine={q.assignee_id === meId} assigned={!!q.assignee_id} status={q.status} estMinutes={q.est_minutes} compact />}
      </div>
    </div>
  );
}
