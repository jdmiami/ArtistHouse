"use client";
import { haptic } from "@/lib/native";
import { useRef, useState } from "react";
import { useKeepForm } from "@/components/useKeepForm";
import { logHours } from "@/app/actions";
import { todayISO, type Quest } from "@/lib/game";
import { isNetworkError, queueHours } from "@/lib/offlineQueue";
import { FormMessage, SubmitButton } from "./SubmitButton";

const SAVED = "Saved on your phone ✔ — it syncs as soon as you're back online.";

export function LogHoursForm({ quests, handle }: { quests: (Pick<Quest, "id" | "title"> & { free?: boolean })[]; handle: string }) {
  const [free, setFree] = useState(false);
  const [questFree, setQuestFree] = useState(false);
  const { state, onSubmit, pending, resetKey } = useKeepForm(async (prev, f) => {
    // Basement, garden, roof: no signal shouldn't mean lost hours.
    if (!navigator.onLine) {
      queueHours(handle, f);
      return { ok: SAVED };
    }
    try {
      return await logHours(prev, f);
    } catch (e) {
      if (!isNetworkError(e)) throw e;
      queueHours(handle, f);
      return { ok: SAVED };
    }
  });
  const hours = useRef<HTMLInputElement>(null);
  const quick = (v: number) => {
    if (hours.current) hours.current.value = String(v);
    haptic("medium");
  };
  return (
    <form onSubmit={onSubmit} key={resetKey} className="grid gap-3 sm:grid-cols-[110px_1fr_1fr_150px_auto] sm:items-end">
      <div>
        <label className="label" htmlFor="log-hours">Hours</label>
        <div className="flex gap-1.5">
          <input id="log-hours" ref={hours} name="hours" type="number" inputMode="decimal" min={0.25} max={16} step={0.25} defaultValue={1} className="input max-sm:w-20 max-sm:shrink-0" required />
          <div className="grid flex-1 grid-cols-4 gap-1.5 sm:hidden">
            {[0.5, 1, 2, 3].map((v) => (
              <button key={v} type="button" onClick={() => quick(v)} className="rounded-xl border border-line bg-white/5 text-sm font-bold active:bg-cyan/20 active:text-cyan">
                {v}h
              </button>
            ))}
          </div>
        </div>
      </div>
      <div>
        <label className="label">What you did</label>
        <input name="note" className="input" placeholder="Fixed the gallery lights" enterKeyHint="done" />
      </div>
      <div>
        <label className="label">Quest (optional)</label>
        <select name="quest_id" className="input" defaultValue="" onChange={(e) => setQuestFree(!!quests.find((q) => q.id === e.target.value)?.free)}>
          <option value="">—</option>
          {quests.some((q) => q.free) && (
            <optgroup label="🏗️ House upgrades (free work)">
              {quests.filter((q) => q.free).map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
            </optgroup>
          )}
          <optgroup label="Quests">
            {quests.filter((q) => !q.free).map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
          </optgroup>
        </select>
      </div>
      <div>
        <label className="label">Date</label>
        <input name="work_date" type="date" className="input" defaultValue={todayISO()} />
      </div>
      <SubmitButton pending={pending} className="btn btn-primary max-sm:w-full max-sm:py-3">{free || questFree ? "Give 🏗️" : "Log ⏳"}</SubmitButton>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:col-span-5">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" name="kind" value="free" checked={free || questFree} disabled={questFree} onChange={(e) => setFree(e.target.checked)} className="h-4 w-4 accent-[var(--amber)]" />
          {questFree && <input type="hidden" name="kind" value="free" />}
          <span>🏗️ Free work <span className="text-muted">— a house upgrade, not counted toward my exchange</span></span>
        </label>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
