"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { assignUnit, deleteUnit, saveUnit, setApplicationsOpen } from "@/app/join-actions";
import { useKeepForm } from "./useKeepForm";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";
import { Avatar } from "./Avatar";
import { haptic } from "@/lib/native";
import { kindOf, UNIT_KINDS, usd, type Unit } from "@/lib/housing";

type P = { id: string; name: string; handle: string; avatar_style: string; avatar_seed: string; avatar_bg: string; unit_id?: string | null };
type Row = { unit: Unit; living: P[]; free: boolean; opening: string | null };

const fmtDay = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function HousingBoard({ rows, people, host, meId, myUnit, open }: { rows: Row[]; people: P[]; host: boolean; meId: string; myUnit: string | null; open: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [edit, setEdit] = useState<Unit | "new" | null>(null);
  const run = (fn: () => Promise<{ ok?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setMsg(r.error ?? r.ok ?? null);
      haptic(r.error ? "heavy" : "light");
      router.refresh();
    });
  const homeless = people.filter((p) => !p.unit_id || !rows.some((r) => r.unit.id === p.unit_id));
  const groups = UNIT_KINDS.map((k) => ({ k, rows: rows.filter((r) => r.unit.kind === k.id) })).filter((g) => g.rows.length);

  return (
    <div className="space-y-4">
      {host && (
        <section className={`card p-4 ${open ? "border-pink/40" : "border-line"}`}>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="pixel text-sm text-pink">Residency applications</h2>
              <p className="mt-1 text-sm text-muted">{open ? "Open — anyone with the join link can apply." : "Closed — set everyone who lives here up first, then open."}</p>
            </div>
            <button
              role="switch"
              aria-checked={open}
              aria-label="Applications open"
              disabled={pending}
              onClick={() => run(() => setApplicationsOpen(!open))}
              className={`relative h-8 w-14 shrink-0 rounded-full transition ${open ? "bg-pink" : "bg-text/15"}`}
            >
              <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${open ? "left-7" : "left-1"}`} />
            </button>
          </div>
          {open && (
            <button
              className="btn btn-sm mt-3"
              onClick={async () => {
                const url = `${location.origin}/join?as=applicant`;
                try {
                  if (navigator.share) await navigator.share({ title: "Apply for a residency", url });
                  else {
                    await navigator.clipboard.writeText(url);
                    setMsg("Apply link copied.");
                  }
                } catch {}
              }}
            >
              <Copy size={14} /> Share the apply link
            </button>
          )}
        </section>
      )}

      {!myUnit && (
        <section className="card border-amber/40 p-4">
          <h2 className="font-bold">Which spot is yours?</h2>
          <p className="mb-2 text-sm text-muted">So the house knows who lives where.</p>
          <select className="input" defaultValue="" disabled={pending} onChange={(e) => e.target.value && run(() => assignUnit(meId, e.target.value))} aria-label="My spot">
            <option value="">Choose…</option>
            {rows.map((r) => <option key={r.unit.id} value={r.unit.id}>{kindOf(r.unit.kind).emoji} {r.unit.name}</option>)}
          </select>
        </section>
      )}

      {msg && <p role="status" className="text-sm font-medium text-lime">{msg}</p>}

      {groups.map(({ k, rows: rs }) => (
        <section key={k.id}>
          <h2 className="pixel mb-2 text-xs text-muted">{k.emoji} {k.label}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rs.map((r) => (
              <div key={r.unit.id} className={`card p-4 ${r.free ? "border-lime/40" : ""}`}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{r.unit.name}</p>
                    <p className="text-xs text-muted">{r.unit.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{usd(r.unit.price_month)}</p>
                    <p className="text-[11px] text-muted">/month</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {r.living.map((p) => (
                    <Link key={p.id} href={`/residents/${p.handle}`} className="flex items-center gap-1.5 rounded-full bg-text/5 py-0.5 pl-0.5 pr-2 text-xs font-semibold">
                      <Avatar r={p} size={24} /> {p.name.split(" ")[0]}
                    </Link>
                  ))}
                  <span className={`chip ml-auto ${r.free ? "border-lime/50 text-lime" : r.opening ? "border-amber/50 text-amber" : ""}`}>
                    {r.free ? (r.living.length ? "Opening now" : "Free") : r.opening ? `Opens ${fmtDay(r.opening)}` : "Taken"}
                  </span>
                </div>
                {host && (
                  <div className="mt-3 flex gap-2 border-t border-line pt-3">
                    <select
                      className="input flex-1 py-2 text-sm"
                      value=""
                      disabled={pending}
                      onChange={(e) => e.target.value && run(() => assignUnit(e.target.value, r.unit.id))}
                      aria-label={`Move someone into ${r.unit.name}`}
                    >
                      <option value="">Move someone in…</option>
                      {people.filter((p) => p.unit_id !== r.unit.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <button className="btn btn-sm" onClick={() => setEdit(r.unit)} aria-label={`Edit ${r.unit.name}`}><Pencil size={14} /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      {host && (
        <>
          <button className="btn w-full" onClick={() => setEdit("new")}><Plus size={16} /> Add a spot</button>
          {homeless.length > 0 && (
            <section className="card p-4">
              <h2 className="pixel mb-2 text-xs text-amber">No spot yet · {homeless.length}</h2>
              <ul className="space-y-2">
                {homeless.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <Avatar r={p} size={28} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
                    <select className="input w-44 py-2 text-sm" value="" disabled={pending} onChange={(e) => e.target.value && run(() => assignUnit(p.id, e.target.value))} aria-label={`Spot for ${p.name}`}>
                      <option value="">Put in…</option>
                      {rows.map((r) => <option key={r.unit.id} value={r.unit.id}>{r.unit.name}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === "new" ? "Add a spot" : "Edit spot"}>
        {edit && <UnitForm key={edit === "new" ? "new" : edit.id} unit={edit === "new" ? null : edit} onDone={() => { setEdit(null); router.refresh(); }} onDelete={(id) => run(async () => { setEdit(null); return deleteUnit(id); })} />}
      </Modal>
    </div>
  );
}

function UnitForm({ unit, onDone, onDelete }: { unit: Unit | null; onDone: () => void; onDelete: (id: string) => void }) {
  const { state, onSubmit, pending } = useKeepForm(async (prev, f) => {
    const r = await saveUnit(prev, f);
    if (r?.ok) setTimeout(onDone, 300);
    return r;
  });
  const [sure, setSure] = useState(false);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {unit && <input type="hidden" name="id" value={unit.id} />}
      <div><label className="label" htmlFor="u-name">Name</label><input id="u-name" name="name" className="input" defaultValue={unit?.name} required maxLength={60} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="u-kind">Kind</label>
          <select id="u-kind" name="kind" className="input" defaultValue={unit?.kind ?? "room"}>{UNIT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.emoji} {k.label}</option>)}</select>
        </div>
        <div><label className="label" htmlFor="u-price">$ / month</label><input id="u-price" name="price_month" type="number" min={0} step={25} inputMode="numeric" className="input" defaultValue={unit?.price_month ?? 500} /></div>
      </div>
      <div>
        <label className="label" htmlFor="u-dep">Security deposit <span className="normal-case tracking-normal text-muted">— blank = one month</span></label>
        <input id="u-dep" name="deposit" type="number" min={0} step={25} inputMode="numeric" className="input" defaultValue={unit?.deposit ?? ""} placeholder={String(unit?.price_month ?? 500)} />
      </div>
      <div><label className="label" htmlFor="u-desc">Description</label><input id="u-desc" name="description" className="input" defaultValue={unit?.description ?? ""} maxLength={300} /></div>
      <div>
        <label className="label" htmlFor="u-av">Opens up on <span className="normal-case tracking-normal text-muted">— if someone&apos;s leaving</span></label>
        <input id="u-av" name="available_from" type="date" className="input" defaultValue={unit?.available_from ?? ""} />
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} className="btn btn-primary flex-1">{unit ? "Save" : "Add spot"}</SubmitButton>
        {unit && (sure ? <button type="button" className="btn border-red/40 text-red" onClick={() => onDelete(unit.id)}>Delete</button> : <button type="button" className="btn" aria-label="Delete spot" onClick={() => setSure(true)}><Trash2 size={16} /></button>)}
      </div>
    </form>
  );
}
