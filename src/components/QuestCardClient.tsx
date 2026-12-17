"use client";
import { haptic } from "@/lib/native";
import { inkOf } from "@/lib/theme";
import { useRef, useState } from "react";
import Link from "next/link";
import { CalendarClock, Repeat, ChevronLeft, ChevronRight } from "lucide-react";
import { categoryById, isOverdue, priorityById, questXp, relDue, STATUSES, zoneById, type Project, type Quest, type QuestStatus, type Resident } from "@/lib/game";
import { avatarUrl } from "./Avatar";

const THRESHOLD = 84;

export function QuestCardClient({ q, assignee, project, onMove }: { q: Quest; assignee?: Resident; project?: Project; meId: string; onMove: (s: QuestStatus) => void }) {
  const pr = priorityById(q.priority);
  const z = zoneById(q.zone);
  const i = STATUSES.findIndex((s) => s.id === q.status);
  const next = STATUSES[i + 1];
  const prev = STATUSES[i - 1];

  // Touch swipe: right moves forward, left moves back. Vertical scrolling stays native (touch-action: pan-y).
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const g = useRef<{ x: number; y: number; axis: "x" | "y" | null; armed: boolean } | null>(null);
  const swiped = useRef(false);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    g.current = { x: e.clientX, y: e.clientY, axis: null, armed: false };
    swiped.current = false;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = g.current;
    if (!s) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (!s.axis && Math.hypot(mx, my) > 8) s.axis = Math.abs(mx) > Math.abs(my) * 1.2 ? "x" : "y";
    if (s.axis !== "x") return;
    swiped.current = true;
    setDragging(true);
    const blocked = (mx > 0 && !next) || (mx < 0 && !prev);
    const v = blocked ? mx / 5 : mx;
    const armed = !blocked && Math.abs(v) >= THRESHOLD;
    if (armed && !s.armed) haptic("medium");
    s.armed = armed;
    setDx(v);
  };
  const end = () => {
    const s = g.current;
    g.current = null;
    setDragging(false);
    if (s?.axis === "x" && s.armed) {
      if (dx > 0 && next) onMove(next.id);
      else if (dx < 0 && prev) onMove(prev.id);
    }
    setDx(0);
  };

  const hint = dx > 0 ? next : dx < 0 ? prev : undefined;
  const armed = Math.abs(dx) >= THRESHOLD && !!hint;

  return (
    <div className="relative">
      {dx !== 0 && (
        <div
          aria-hidden
          className={`absolute inset-0 flex items-center rounded-[18px] px-4 text-sm font-bold transition-colors ${dx > 0 ? "justify-start" : "justify-end"}`}
          style={{
            background: armed ? (hint?.id === "done" ? "color-mix(in oklab, var(--lime) 35%, transparent)" : "color-mix(in oklab, var(--cyan) 28%, transparent)") : "var(--track)",
            color: armed ? "var(--text)" : "var(--muted)",
          }}
        >
          {hint ? `${dx > 0 ? "" : "← "}${hint.emoji} ${hint.label}${dx > 0 ? " →" : ""}` : "—"}
        </div>
      )}
      <div
        data-quest-card
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onClickCapture={(e) => {
          if (swiped.current) {
            e.preventDefault();
            e.stopPropagation();
            swiped.current = false;
          }
        }}
        className={`card card-hover relative p-3 ${q.status === "done" ? "opacity-60" : ""}`}
        style={{
          borderLeft: `3px solid ${pr.color}`,
          transform: dx ? `translateX(${dx}px) rotate(${dx / 60}deg)` : undefined,
          transition: dragging ? "none" : "transform .22s cubic-bezier(.2,.9,.3,1)",
          touchAction: "pan-y",
          background: dx ? "var(--panel)" : undefined,
        }}
      >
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
            {project && <span className="chip" style={{ color: inkOf(project.color) }}>{project.emoji}</span>}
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
            <button className="btn btn-sm h-10 min-w-10 justify-center px-2" disabled={!prev} onClick={() => prev && onMove(prev.id)} aria-label="Move back"><ChevronLeft size={14} /></button>
            {next && (
              <button className={`btn btn-sm h-10 min-w-10 justify-center px-2 ${next.id === "done" ? "max-md:border-transparent max-md:bg-lime max-md:text-ink" : ""}`} onClick={() => onMove(next.id)} aria-label="Move forward">
                <span className="pl-1 text-xs md:hidden">{next.emoji} {next.label}</span>
                <ChevronRight size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
