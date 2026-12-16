"use client";
import { useOptimistic, useTransition } from "react";
import { setQuestStatus } from "@/app/actions";
import { STATUSES, type Project, type Quest, type QuestStatus, type Resident } from "@/lib/game";
import { QuestCardClient } from "./QuestCardClient";
import { burst } from "./Confetti";

export function QuestBoard({ quests, residents, projects, meId }: { quests: Quest[]; residents: Resident[]; projects: Project[]; meId: string }) {
  const [, start] = useTransition();
  const [optimistic, move] = useOptimistic(quests, (state, { id, status }: { id: string; status: QuestStatus }) =>
    state.map((q) => (q.id === id ? { ...q, status } : q)),
  );
  const drop = (status: QuestStatus) => (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/quest");
    const q = optimistic.find((x) => x.id === id);
    if (!q || q.status === status) return;
    if (status === "done") burst();
    start(async () => {
      move({ id, status });
      await setQuestStatus(id, status);
    });
  };
  return (
    <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-4">
      {STATUSES.map((s) => {
        const col = optimistic.filter((q) => q.status === s.id);
        return (
          <section
            key={s.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop(s.id)}
            className="card min-h-40 w-[82vw] shrink-0 snap-center p-3 sm:w-auto"
          >
            <h2 className="mb-3 flex items-center justify-between px-1">
              <span className="pixel text-xs">{s.emoji} {s.label}</span>
              <span className="chip">{col.length}</span>
            </h2>
            <div className="space-y-2.5">
              {col.slice(0, s.id === "done" ? 30 : 200).map((q) => (
                <div key={q.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/quest", q.id)} className="cursor-grab active:cursor-grabbing">
                  <QuestCardClient
                    q={q}
                    assignee={residents.find((r) => r.id === q.assignee_id)}
                    project={projects.find((p) => p.id === q.project_id)}
                    meId={meId}
                    onMove={(status) => start(async () => { if (status === "done") burst(); move({ id: q.id, status }); await setQuestStatus(q.id, status); })}
                  />
                </div>
              ))}
              {!col.length && <p className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted">Drop quests here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
