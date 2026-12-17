"use client";
import { useOptimistic, useState, useTransition } from "react";
import { setQuestStatus } from "@/app/actions";
import { STATUSES, type Project, type Quest, type QuestStatus, type Resident } from "@/lib/game";
import { QuestCardClient } from "./QuestCardClient";
import { burst } from "./Confetti";
import { useMedia } from "./useMedia";

export function QuestBoard({ quests, residents, projects, meId }: { quests: Quest[]; residents: Resident[]; projects: Project[]; meId: string }) {
  const [, start] = useTransition();
  const [tab, setTab] = useState<QuestStatus>("todo");
  const [optimistic, move] = useOptimistic(quests, (state, { id, status }: { id: string; status: QuestStatus }) =>
    state.map((q) => (q.id === id ? { ...q, status } : q)),
  );
  const moveTo = (id: string, status: QuestStatus) => {
    if (status === "done") burst();
    start(async () => {
      move({ id, status });
      await setQuestStatus(id, status);
    });
  };
  const drop = (status: QuestStatus) => (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/quest");
    const q = optimistic.find((x) => x.id === id);
    if (q && q.status !== status) moveTo(id, status);
  };
  const mouse = useMedia("(pointer: fine)"); // HTML drag-and-drop only with a mouse; touch uses swipes
  const count = (s: QuestStatus) => optimistic.filter((q) => q.status === s).length;

  return (
    <div>
      {/* Phones: one column at a time, switched with thumb-sized tabs that stick under the header. */}
      <div role="tablist" aria-label="Quest status" className="sticky top-[env(safe-area-inset-top)] z-30 -mx-3 mb-3 grid grid-cols-4 gap-1 border-b border-line bg-ink/85 px-3 py-2 backdrop-blur-lg md:hidden">
        {STATUSES.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={tab === s.id}
            onClick={() => setTab(s.id)}
            className={`flex flex-col items-center rounded-xl py-1.5 text-[11px] font-bold transition ${tab === s.id ? "bg-white/10 text-text" : "text-muted"}`}
          >
            <span className="text-base leading-none">{s.emoji}</span>
            <span className="mt-0.5 truncate">{s.label}</span>
            <span className={`pixel mt-0.5 text-[10px] ${tab === s.id ? "text-lime" : ""}`}>{count(s.id)}</span>
          </button>
        ))}
      </div>

      <p className="-mt-1 mb-3 text-center text-[11px] text-muted md:hidden">Swipe a card → to move it forward, ← to send it back.</p>

      <div className="md:grid md:grid-cols-2 md:gap-3 xl:grid-cols-4">
        {STATUSES.map((s) => {
          const col = optimistic.filter((q) => q.status === s.id);
          return (
            <section
              key={s.id}
              data-col={s.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={drop(s.id)}
              className={`md:min-h-40 md:rounded-[18px] md:border md:border-line md:bg-white/[.03] md:p-3 ${tab === s.id ? "" : "hidden md:block"}`}
            >
              <h2 className="mb-3 hidden items-center justify-between px-1 md:flex">
                <span className="pixel text-xs">{s.emoji} {s.label}</span>
                <span className="chip">{col.length}</span>
              </h2>
              <div className="space-y-2.5">
                {col.slice(0, s.id === "done" ? 30 : 200).map((q) => (
                  <div key={q.id} draggable={mouse} onDragStart={(e) => e.dataTransfer.setData("text/quest", q.id)} className="md:cursor-grab md:active:cursor-grabbing">
                    <QuestCardClient
                      q={q}
                      assignee={residents.find((r) => r.id === q.assignee_id)}
                      project={projects.find((p) => p.id === q.project_id)}
                      meId={meId}
                      onMove={(status) => moveTo(q.id, status)}
                    />
                  </div>
                ))}
                {!col.length && (
                  <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
                    <span className="hidden md:inline">Drop quests here</span>
                    <span className="md:hidden">Nothing {s.label.toLowerCase()} right now.</span>
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
