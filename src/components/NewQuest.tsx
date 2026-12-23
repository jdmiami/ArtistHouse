"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import { createQuest, updateQuest } from "@/app/actions";
import { CATEGORIES, PRIORITIES, RECURRENCES, ZONES, type Project, type Quest, type Resident } from "@/lib/game";
import { FormMessage, SubmitButton } from "./SubmitButton";

type Props = {
  residents: Resident[];
  projects: Project[];
  suggestion?: { name: string; reason: string } | null;
  quest?: Quest;
  defaults?: Partial<Pick<Quest, "zone" | "project_id" | "category">>;
  onDone?: () => void;
};

export function QuestForm({ residents, projects, suggestion, quest, defaults, onDone }: Props) {
  const { state, onSubmit, pending, resetKey } = useKeepForm(quest ? updateQuest : createQuest);
  useEffect(() => {
    if (resetKey && !quest) onDone?.();
  }, [resetKey, quest, onDone]);
  const d = { ...defaults, ...quest };
  return (
    <form key={quest ? "edit" : resetKey} onSubmit={onSubmit} className="space-y-3">
      {quest && <input type="hidden" name="id" value={quest.id} />}
      <div>
        <label className="label" htmlFor="title">Quest</label>
        <input id="title" name="title" className="input text-base" required autoFocus={!quest} defaultValue={quest?.title} placeholder="Fix the wobbly studio table" />
      </div>
      <div>
        <label className="label" htmlFor="description">Details</label>
        <textarea id="description" name="description" rows={2} className="input" defaultValue={quest?.description ?? ""} placeholder="Where are the tools? What does done look like?" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Room</label>
          <select name="zone" className="input" defaultValue={d.zone ?? "common"}>
            {ZONES.map((z) => <option key={z.id} value={z.id}>{z.emoji} {z.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Type</label>
          <select name="category" className="input" defaultValue={d.category ?? "maintenance"}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Priority</label>
          <select name="priority" className="input" defaultValue={quest?.priority ?? "normal"}>
            {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}{p.bonus ? ` (+${p.bonus} XP)` : ""}</option>)}
          </select>
        </div>
        <div>
          <label className="label">XP</label>
          <input name="points" type="number" min={1} max={200} className="input" defaultValue={quest?.points ?? 10} />
        </div>
        <div>
          <label className="label">Est. minutes</label>
          <input name="est_minutes" type="number" min={5} step={5} className="input" defaultValue={quest?.est_minutes ?? 30} />
        </div>
        <div>
          <label className="label">Due</label>
          <input name="due_date" type="date" className="input" defaultValue={quest?.due_date ?? ""} />
        </div>
        <div>
          <label className="label">Repeats</label>
          <select name="recurrence" className="input" defaultValue={quest?.recurrence ?? "none"}>
            {RECURRENCES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="label">Who</label>
          <select name="assignee_id" className="input" defaultValue={quest ? quest.assignee_id ?? "" : ""}>
            <option value="">Up for grabs</option>
            {!quest && <option value="auto">⚖️ Fair rotation{suggestion ? ` → ${suggestion.name}` : ""}</option>}
            <option value="me">Me</option>
            {residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          {suggestion && !quest && <p className="mt-1 text-[11px] text-muted">Fair rotation picks {suggestion.name}: {suggestion.reason}</p>}
        </div>
      </div>
      <div>
        <label className="label">Project</label>
        <select name="project_id" className="input" defaultValue={d.project_id ?? ""}>
          <option value="">— none —</option>
          {projects.filter((p) => p.status !== "done" || p.id === d.project_id).map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.title}</option>)}
        </select>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary w-full" pendingText="Saving…">{quest ? "Save quest" : "Post quest 📜"}</SubmitButton>
    </form>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", k);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", k);
    };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  // Portal to <body> so no parent stacking context (transforms, animations) can paint over the sheet.
  return createPortal(
    <div className="animate-fade vv-fit fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center md:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="card animate-sheet sheet-max w-full max-w-xl overflow-y-auto overscroll-contain rounded-b-none bg-panel px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-b-md md:pt-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-text/20 md:hidden" aria-hidden />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="marker riso text-2xl leading-tight">{title}</h2>
          <button onClick={onClose} className="btn btn-ghost btn-sm" aria-label="Close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function NewQuestButton({ className, children, openOnParam, ...props }: Omit<Props, "quest" | "onDone"> & { label?: string; className?: string; children?: React.ReactNode; openOnParam?: boolean }) {
  const [open, setOpen] = useState(false);
  // Home-screen "New quest" shortcut lands on /quests?new=1.
  useEffect(() => {
    if (!openOnParam) return;
    const u = new URL(window.location.href);
    if (u.searchParams.get("new") !== "1") return;
    u.searchParams.delete("new");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    const t = setTimeout(() => setOpen(true), 0);
    return () => clearTimeout(t);
  }, [openOnParam]);
  return (
    <>
      <button className={className ?? "btn btn-primary btn-sm"} onClick={() => setOpen(true)}>
        {children ?? (
          <>
            <Plus size={14} /> {props.label ?? "New quest"}
          </>
        )}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="New quest">
        <QuestForm {...props} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
