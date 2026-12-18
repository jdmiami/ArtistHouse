"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { setupHouse } from "@/app/actions";
import { FormMessage, SubmitButton } from "@/components/SubmitButton";

export function SetupForm() {
  const { state, onSubmit, pending } = useKeepForm(setupHouse);
  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-6">
      <div>
        <label className="label" htmlFor="house_name">House name</label>
        <input id="house_name" name="house_name" className="input" defaultValue="Artist House" placeholder="Artist House" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input id="name" name="name" className="input" placeholder="Jade" required />
        </div>
        <div>
          <label className="label" htmlFor="pin">Your PIN (4–8 digits)</label>
          <input id="pin" name="pin" className="input" inputMode="numeric" pattern="\d{4,8}" type="password" required />
        </div>
        <div>
          <label className="label" htmlFor="invite_code">House invite code</label>
          <input id="invite_code" name="invite_code" className="input" placeholder="paint-the-roof" required minLength={4} />
          <p className="mt-1 text-xs text-muted">Residents use this to join. Change it anytime.</p>
        </div>
        <div>
          <label className="label" htmlFor="hours">Your weekly hours commitment</label>
          <input id="hours" name="hours" className="input" type="number" min={0} max={60} step={0.5} defaultValue={8} />
        </div>
      </div>
      <label className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
        <input type="checkbox" name="seed" defaultChecked className="h-4 w-4 accent-[var(--lime)]" />
        <span>Add 10 starter quests (trash, kitchen, bathrooms, garden, gutters…)</span>
      </label>
      {/* The house clock: "today", "late" and the week follow the founder's time zone. */}
      <input type="hidden" name="timezone" ref={(el) => { if (el) el.value = Intl.DateTimeFormat().resolvedOptions().timeZone; }} />
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary w-full" pendingText="Building the house…">Found the house ✨</SubmitButton>
    </form>
  );
}
