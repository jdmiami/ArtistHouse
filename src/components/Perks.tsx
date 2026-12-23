"use client";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { decidePerk, deletePerk, proposePerk, votePerk } from "@/app/actions";
import { haptic } from "@/lib/native";
import type { Resident } from "@/lib/game";
import { useKeepForm } from "./useKeepForm";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";

const EMOJIS = ["✨", "☕", "🧺", "🔥", "🎾", "🧘", "🛋️", "📶", "🚲", "🖨️", "🌞", "🎹", "🪴", "🏓", "🛁", "🍕"];

export function ProposePerkButton({ isOwner }: { isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const [emoji, setEmoji] = useState("✨");
  const { state, onSubmit, pending, resetKey } = useKeepForm(async (prev, f) => {
    const r = await proposePerk(prev, f);
    if (r?.ok) setOpen(false);
    return r;
  });
  return (
    <>
      <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> {isOwner ? "Offer a perk" : "Suggest a perk"}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={isOwner ? "Offer a perk to the house" : "Suggest a perk"}>
        <form onSubmit={onSubmit} key={resetKey} className="space-y-3">
          <input type="hidden" name="emoji" value={emoji} />
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((e) => (
              <button type="button" key={e} aria-label={`Icon ${e}`} onClick={() => setEmoji(e)} aria-pressed={emoji === e} className="tile grid h-11 w-11 place-items-center text-lg">{e}</button>
            ))}
          </div>
          <div><label className="label" htmlFor="perk-title">Perk or amenity</label><input id="perk-title" name="title" className="input" required maxLength={100} placeholder="Espresso machine for the kitchen" /></div>
          <div><label className="label" htmlFor="perk-desc">Details</label><textarea id="perk-desc" name="description" rows={3} maxLength={1000} className="input" placeholder="What it is, where it goes, what setting it up takes." /></div>
          <div><label className="label" htmlFor="perk-cost">Rough cost ($, optional)</label><input id="perk-cost" name="est_cost" type="number" inputMode="decimal" min={0} step={1} className="input" /></div>
          <FormMessage state={state} />
          <SubmitButton pending={pending} className="btn btn-primary w-full">Put it to a vote ✨</SubmitButton>
        </form>
      </Modal>
    </>
  );
}

export function VoteButton({ id, voted, count, open }: { id: string; voted: boolean; count: number; open: boolean }) {
  const [busy, start] = useTransition();
  const [opt, setOpt] = useState<{ voted: boolean; count: number } | null>(null);
  const v = opt ?? { voted, count };
  return (
    <button
      type="button"
      disabled={!open || busy}
      aria-pressed={v.voted}
      aria-label={v.voted ? `Remove my vote (${v.count} votes)` : `Vote for this (${v.count} votes)`}
      onClick={() => {
        setOpt({ voted: !v.voted, count: v.count + (v.voted ? -1 : 1) });
        haptic(v.voted ? "light" : "medium");
        start(async () => { await votePerk(id); setOpt(null); });
      }}
      className={`group flex w-16 shrink-0 flex-col items-center gap-1.5 active:translate-y-px ${!open ? "opacity-60" : ""}`}
    >
      {/* The ballot box: empty until you mark it. */}
      <span aria-hidden className={`marker grid h-14 w-14 place-items-center rounded-[4px] border-2 border-text text-4xl leading-none ${v.voted ? "bg-lime text-on-accent shadow-[3px_3px_0_var(--text)]" : "bg-well text-transparent md:group-hover:text-text/25"}`}>✗</span>
      <span className="text-xs font-bold">{v.count === 1 ? "1 vote" : `${v.count} votes`}</span>
    </button>
  );
}

export function DecidePerk({ id, status, residents, defaultHours, bare = false }: { id: string; status: string; residents: Pick<Resident, "id" | "name">[]; defaultHours: number; bare?: boolean }) {
  const [mode, setMode] = useState<null | "bought">(null);
  const { state, onSubmit, pending } = useKeepForm(decidePerk);
  const quick = (decision: string) => {
    const f = new FormData();
    f.set("id", id); f.set("decision", decision);
    return decidePerk(undefined, f);
  };
  const [busy, start] = useTransition();
  return (
    <div className={bare ? "" : "tear mt-4 pt-3"}>
      {status === "voting" && mode !== "bought" && (
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-sm btn-primary" onClick={() => setMode("bought")}>Bought it</button>
          <button className="btn btn-sm" disabled={busy} onClick={() => start(async () => { await quick("declined"); })}>Decline</button>
        </div>
      )}
      {mode === "bought" && (
        <form onSubmit={onSubmit} className="space-y-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="decision" value="bought" />
          <p className="text-sm">Setting it up becomes an upgrade project. Hours on it are <b className="text-amber">free work</b> — thanked with XP, not counted toward work-exchange.</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor={`fh-${id}`}>Free hours each</label><input id={`fh-${id}`} name="free_hours_each" type="number" inputMode="decimal" min={0} max={100} step={0.5} defaultValue={defaultHours} className="input" /></div>
            <div>
              <label className="label" htmlFor={`lead-${id}`}>Who leads setup</label>
              <select id={`lead-${id}`} name="lead_id" className="input" defaultValue=""><option value="">Me</option>{residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
            </div>
          </div>
          <FormMessage state={state} />
          <div className="flex gap-2"><SubmitButton pending={pending} className="btn btn-primary btn-sm">Create upgrade project</SubmitButton><button type="button" className="btn btn-sm" onClick={() => setMode(null)}>Cancel</button></div>
        </form>
      )}
      {status === "bought" && <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => start(async () => { await quick("installed"); })}>Mark installed</button>}
      {status === "declined" && <button className="btn btn-sm" disabled={busy} onClick={() => start(async () => { await quick("voting"); })}>Reopen vote</button>}
    </div>
  );
}

export function DeletePerkButton({ id }: { id: string }) {
  const [busy, start] = useTransition();
  return (
    <button type="button" disabled={busy} onClick={() => confirm("Remove this perk?") && start(async () => { await deletePerk(id); })} className="grid h-10 w-10 place-items-center text-muted active:text-red" aria-label="Remove perk">
      <Trash2 size={15} />
    </button>
  );
}
