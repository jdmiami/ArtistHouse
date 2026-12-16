"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { logHours } from "@/app/actions";
import { todayISO, type Quest } from "@/lib/game";
import { FormMessage, SubmitButton } from "./SubmitButton";

export function LogHoursForm({ quests }: { quests: Pick<Quest, "id" | "title">[] }) {
  const { state, onSubmit, pending, resetKey } = useKeepForm(logHours);
  return (
    <form onSubmit={onSubmit} key={resetKey} className="grid gap-3 sm:grid-cols-[110px_1fr_1fr_150px_auto] sm:items-end">
      <div>
        <label className="label">Hours</label>
        <input name="hours" type="number" min={0.25} max={16} step={0.25} defaultValue={1} className="input" required />
      </div>
      <div>
        <label className="label">What you did</label>
        <input name="note" className="input" placeholder="Fixed the gallery lights" />
      </div>
      <div>
        <label className="label">Quest (optional)</label>
        <select name="quest_id" className="input" defaultValue="">
          <option value="">—</option>
          {quests.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Date</label>
        <input name="work_date" type="date" className="input" defaultValue={todayISO()} />
      </div>
      <SubmitButton pending={pending} className="btn btn-primary">Log ⏳</SubmitButton>
      <div className="sm:col-span-5"><FormMessage state={state} /></div>
    </form>
  );
}
