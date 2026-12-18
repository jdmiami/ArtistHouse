"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Download, Plus, X } from "lucide-react";
import { cancelPending, confirmPayment, postRent, recordEntry, rejectPayment, reportPayment, saveRentSettings, setRentTerms, voidEntry } from "@/app/rent-actions";
import { useKeepForm } from "./useKeepForm";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";
import { Avatar } from "./Avatar";
import { haptic } from "@/lib/native";
import { account, dayLabel, KIND_LABEL, METHODS, methodLabel, money, monthLabel, STATUS_CHIP, type Entry, type EntryKind, type RentStatus } from "@/lib/rent";
import type { RentPerson } from "@/lib/data";

type Acct = ReturnType<typeof account>;
type Res = { ok?: string; error?: string };

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<Res | null>(null);
  const run = (fn: () => Promise<Res>) =>
    start(async () => {
      const r = await fn();
      setMsg(r);
      haptic(r.error ? "heavy" : "light");
      router.refresh();
    });
  return { pending, msg, run };
}

const Chip = ({ s }: { s: RentStatus }) => <span className={`chip ${STATUS_CHIP[s].cls}`}>{STATUS_CHIP[s].label}</span>;

// ---------------- A resident's own rent ----------------

export function MyRent({ entries, acct, status, monthly, unit, nextDue, instructions }: { entries: Entry[]; acct: Acct; status: RentStatus; monthly: number; unit: string | null; nextDue: string; instructions: string | null }) {
  const [paying, setPaying] = useState(false);
  const { run, pending, msg } = useRun();
  const mine = entries.filter((e) => e.status === "pending");
  const none = status === "none" && !acct.depositDue;
  const tone = status === "late" ? "border-red/50" : status === "due" ? "border-amber/40" : "border-lime/30";

  return (
    <div className="space-y-3">
      <section className={`card p-4 ${tone}`} aria-label="My rent">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="pixel text-sm text-lime">My rent</h2>
            {none ? (
              <p className="mt-2 text-sm text-muted">No rent is set up for you. If you pay, a host will add it here.</p>
            ) : (
              <>
                <p className="mt-2 text-4xl font-bold tabular-nums" data-testid="my-balance">
                  {acct.balance > 0 ? money(acct.balance) : acct.balance < 0 ? money(-acct.balance) : "$0"}
                </p>
                <p className="text-sm text-muted">
                  {acct.balance > 0 ? (status === "late" ? "late — talk to a host if you need a plan" : `due ${dayLabel(nextDue)}`) : acct.balance < 0 ? "in credit — it comes off next month" : "all paid up 🖤"}
                </p>
              </>
            )}
          </div>
          {!none && <Chip s={status} />}
        </div>
        {!none && (
          <p className="mt-3 text-xs text-muted">
            {monthly ? `${money(monthly)}/month` : "No monthly rent"}
            {unit ? ` · ${unit}` : ""}
            {acct.pending ? ` · ${money(acct.pending)} waiting for a host to confirm` : ""}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => setPaying(true)}>I paid</button>
        </div>
        {mine.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {mine.map((e) => (
              <li key={e.id} className="flex items-center gap-2 rounded-xl bg-well px-3 py-2 text-sm">
                <span className="flex-1">⏳ {money(e.amount)} {e.kind === "deposit_paid" ? "deposit" : ""} · {methodLabel(e.method)} · {dayLabel(e.on_date)}</span>
                <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => run(() => cancelPending(e.id))}>Take back</button>
              </li>
            ))}
          </ul>
        )}
        {msg && <FormMessage state={msg} />}
      </section>

      {(acct.depositDue > 0 || acct.depositHeld > 0) && (
        <section className="card p-4" aria-label="My deposit">
          <h2 className="pixel text-sm text-cyan">Security deposit</h2>
          <p className="mt-2 text-2xl font-bold tabular-nums">{money(acct.depositHeld)} <span className="text-sm font-normal text-muted">held</span></p>
          <p className="text-sm text-muted">{acct.depositOwed > 0 ? `${money(acct.depositOwed)} still to pay of ${money(acct.depositDue)}` : "Fully paid. It comes back when you move out, minus anything agreed."}</p>
        </section>
      )}

      {instructions && (
        <section className="card p-4" aria-label="How to pay">
          <h2 className="pixel text-sm text-pink">How to pay</h2>
          <p className="mt-2 text-sm whitespace-pre-wrap">{instructions}</p>
        </section>
      )}

      {entries.length > 0 && (
        <section className="card p-4">
          <h2 className="pixel text-sm">History</h2>
          <Ledger entries={entries} />
        </section>
      )}

      <Modal open={paying} onClose={() => setPaying(false)} title="I paid">
        <PayForm suggested={Math.max(0, acct.balance) || monthly} depositOwed={acct.depositOwed} onDone={() => setPaying(false)} />
      </Modal>
    </div>
  );
}

function PayForm({ suggested, depositOwed, onDone }: { suggested: number; depositOwed: number; onDone: () => void }) {
  const { state, onSubmit, pending } = useKeepForm(async (prev, f) => {
    const r = await reportPayment(prev, f);
    if (r?.ok) setTimeout(onDone, 700);
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {depositOwed > 0 && (
        <fieldset className="flex gap-2">
          <legend className="label">For</legend>
          <label className="chip cursor-pointer has-[:checked]:bg-lime/20 has-[:checked]:text-lime"><input type="radio" name="kind" value="payment" defaultChecked className="sr-only" />Rent</label>
          <label className="chip cursor-pointer has-[:checked]:bg-lime/20 has-[:checked]:text-lime"><input type="radio" name="kind" value="deposit_paid" className="sr-only" />Deposit</label>
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="pay-amount">Amount $</label><input id="pay-amount" name="amount" inputMode="decimal" className="input" defaultValue={suggested || ""} required /></div>
        <div>
          <label className="label" htmlFor="pay-method">How</label>
          <select id="pay-method" name="method" className="input" defaultValue="zelle">{METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="pay-date">Paid on</label><input id="pay-date" name="on_date" type="date" className="input" /></div>
        <div><label className="label" htmlFor="pay-ref">Reference</label><input id="pay-ref" name="reference" className="input" maxLength={80} placeholder="Optional" /></div>
      </div>
      <p className="text-xs text-muted">Never type card or bank numbers here. A host confirms it when it lands.</p>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary w-full">Tell the house</SubmitButton>
    </form>
  );
}

function Ledger({ entries, onVoid, busy }: { entries: Entry[]; onVoid?: (id: string) => void; busy?: boolean }) {
  return (
    <ul className="mt-2 divide-y divide-line">
      {entries.map((e) => {
        const k = KIND_LABEL[e.kind];
        const owe = k.sign > 0;
        return (
          <li key={e.id} className={`flex items-center gap-3 py-2 text-sm ${e.status === "void" ? "opacity-50" : ""}`}>
            <span aria-hidden>{k.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className={e.status === "void" ? "line-through" : ""}>
                {k.label}
                {e.status === "pending" && <span className="ml-1 text-amber">· waiting</span>}
                {e.status === "void" && <span className="ml-1 no-underline">· crossed out</span>}
              </p>
              <p className="truncate text-xs text-muted">{[dayLabel(e.on_date), methodLabel(e.method), e.reference, e.note].filter(Boolean).join(" · ")}</p>
            </div>
            <span className={`font-semibold tabular-nums ${k.deposit ? "text-cyan" : owe ? "" : "text-lime"}`}>{owe ? "" : "−"}{money(e.amount)}</span>
            {onVoid && e.status === "ok" && (
              <button className="btn btn-ghost btn-sm" aria-label={`Cross out ${k.label} ${money(e.amount)}`} disabled={busy} onClick={() => onVoid(e.id)}><X size={14} /></button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------------- The house's book (money hosts) ----------------

type Row = { p: RentPerson; unit: string | null; monthly: number; acct: Acct; status: RentStatus; entries: Entry[] };
type Pending = Entry & { who: string };

export function HostRent({
  period,
  today,
  rows,
  pending,
  totals,
  posted,
  billable,
  settings,
}: {
  period: string;
  today: string;
  rows: Row[];
  pending: Pending[];
  totals: { expected: number; collected: number; outstanding: number; deposits: number };
  posted: number;
  billable: number;
  settings: { rent_due_day: number; rent_grace_days: number; late_fee: number; rent_auto: boolean; rent_instructions: string };
}) {
  const { run, pending: busy, msg } = useRun();
  const [record, setRecord] = useState<Row | null>(null);
  const [why, setWhy] = useState<Record<string, string>>({});
  const order: RentStatus[] = ["late", "due", "credit", "paid", "none"];
  const sorted = [...rows].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.acct.balance - a.acct.balance || a.p.name.localeCompare(b.p.name));

  return (
    <div className="space-y-3">
      <h2 className="pt-2 text-lg font-bold">House book · {monthLabel(period)}</h2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          ["Rent posted", totals.expected, "text-text"],
          ["Collected", totals.collected, "text-lime"],
          ["Open", totals.outstanding, totals.outstanding ? "text-amber" : "text-text"],
          ["Deposits held", totals.deposits, "text-cyan"],
        ].map(([l, v, c]) => (
          <div key={l as string} className="card p-3">
            <p className="label">{l}</p>
            <p className={`text-xl font-bold tabular-nums ${c}`}>{money(v as number)}</p>
          </div>
        ))}
      </div>

      {posted < billable && (
        <section className="card flex flex-wrap items-center gap-3 border-pink/40 p-4">
          <p className="min-w-0 flex-1 text-sm">{posted ? `${billable - posted} of ${billable} still need ${monthLabel(period)} rent.` : `${monthLabel(period)} rent isn't posted yet.`} {settings.rent_auto ? "The house posts it on the 1st; post now to start mid-month." : ""}</p>
          <button className="btn btn-primary" disabled={busy} onClick={() => run(() => postRent(today))}>Post {monthLabel(period).split(" ")[0]} rent</button>
        </section>
      )}

      {pending.length > 0 && (
        <section id="pending" className="card space-y-2 border-amber/40 p-4">
          <h3 className="pixel text-sm text-amber">Waiting to confirm · {pending.length}</h3>
          {pending.map((e) => (
            <div key={e.id} className="rounded-xl bg-well p-3" data-pending={e.who}>
              <p className="text-sm"><b>{e.who}</b> paid <b>{money(e.amount)}</b>{e.kind === "deposit_paid" ? " (deposit)" : ""} · {methodLabel(e.method)} · {dayLabel(e.on_date)}{e.reference ? ` · ${e.reference}` : ""}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(() => confirmPayment(e.id))}><Check size={14} /> It landed</button>
                <input className="input min-w-0 flex-1 py-1.5 text-sm" placeholder="Why not? (optional)" aria-label={`Why ${e.who}'s payment isn't received`} value={why[e.id] ?? ""} onChange={(x) => setWhy({ ...why, [e.id]: x.target.value })} maxLength={200} />
                <button className="btn btn-sm" disabled={busy} onClick={() => run(() => rejectPayment(e.id, why[e.id] ?? ""))}>Not received</button>
              </div>
            </div>
          ))}
        </section>
      )}
      {msg && <FormMessage state={msg} />}

      <section className="card p-2 md:p-3" aria-label="Rent roll">
        <div className="flex items-center justify-between px-2 pt-1">
          <h3 className="pixel text-sm">Rent roll</h3>
          <a className="btn btn-ghost btn-sm" href="/api/export/rent" download><Download size={14} /> CSV</a>
        </div>
        {sorted.length === 0 && <p className="p-3 text-sm text-muted">No residents yet.</p>}
        <ul className="divide-y divide-line">
          {sorted.map((r) => (
            <li key={r.p.id} data-person={r.p.name}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl p-2 hover:bg-text/5">
                  <Avatar r={r.p} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.p.name}{!r.p.active && <span className="text-muted"> · moved out</span>}</p>
                    <p className="truncate text-xs text-muted">{[r.unit, r.monthly ? `${money(r.monthly)}/mo` : "no rent", r.acct.depositHeld ? `${money(r.acct.depositHeld)} deposit` : r.acct.depositOwed ? `${money(r.acct.depositOwed)} deposit owed` : null].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold tabular-nums ${r.acct.balance > 0 ? "text-amber" : r.acct.balance < 0 ? "text-cyan" : ""}`}>{r.acct.balance < 0 ? `+${money(-r.acct.balance)}` : money(r.acct.balance)}</p>
                    <Chip s={r.status} />
                  </div>
                </summary>
                <div className="space-y-3 px-2 pb-3">
                  <div className="flex flex-wrap gap-2">
                    <button className="btn btn-primary btn-sm" onClick={() => setRecord(r)}><Plus size={14} /> Record</button>
                  </div>
                  <TermsForm r={r} />
                  {r.entries.length ? <Ledger entries={r.entries} busy={busy} onVoid={(id) => run(() => voidEntry(id))} /> : <p className="text-sm text-muted">Nothing yet.</p>}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <details className="card p-4">
        <summary className="cursor-pointer pixel text-sm">Rent settings</summary>
        <SettingsForm s={settings} />
      </details>

      <Modal open={!!record} onClose={() => setRecord(null)} title={record ? `Record · ${record.p.name}` : "Record"}>
        {record && <RecordForm r={record} today={today} onDone={() => setRecord(null)} />}
      </Modal>
    </div>
  );
}

const RECORD_KINDS: { id: EntryKind; label: string }[] = [
  { id: "payment", label: "💸 Rent payment received" },
  { id: "deposit_paid", label: "🔐 Deposit received" },
  { id: "credit", label: "🎁 Credit (discount, work trade)" },
  { id: "fee", label: "🧾 Extra charge (utilities, damage…)" },
  { id: "rent", label: "🏠 Rent charge (by hand)" },
  { id: "deposit_due", label: "🔐 Deposit owed (set / add)" },
  { id: "deposit_refund", label: "↩️ Deposit returned" },
  { id: "deposit_kept", label: "🧰 Deposit kept (with reason)" },
];

function RecordForm({ r, today, onDone }: { r: Row; today: string; onDone: () => void }) {
  const [kind, setKind] = useState<EntryKind>("payment");
  const { state, onSubmit, pending } = useKeepForm(async (prev, f) => {
    const x = await recordEntry(prev, f);
    if (x?.ok) setTimeout(onDone, 500);
    return x;
  });
  const moneyMoves = kind === "payment" || kind === "deposit_paid" || kind === "deposit_refund";
  const suggested = kind === "payment" ? Math.max(0, r.acct.balance) || r.monthly : kind === "deposit_paid" ? r.acct.depositOwed : kind === "deposit_refund" || kind === "deposit_kept" ? r.acct.depositHeld : kind === "rent" ? r.monthly : 0;
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="resident_id" value={r.p.id} />
      <div>
        <label className="label" htmlFor="rec-kind">What</label>
        <select id="rec-kind" name="kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as EntryKind)}>
          {RECORD_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="rec-amount">Amount $</label><input key={kind} id="rec-amount" name="amount" inputMode="decimal" className="input" defaultValue={suggested || ""} required /></div>
        <div><label className="label" htmlFor="rec-date">{moneyMoves ? "On" : "Due"}</label><input id="rec-date" name="on_date" type="date" className="input" defaultValue={today} /></div>
      </div>
      {moneyMoves && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="rec-method">How</label>
            <select id="rec-method" name="method" className="input" defaultValue="zelle">{METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
          </div>
          <div><label className="label" htmlFor="rec-ref">Reference</label><input id="rec-ref" name="reference" className="input" maxLength={80} placeholder="Optional" /></div>
        </div>
      )}
      {kind === "rent" && <div><label className="label" htmlFor="rec-period">For month</label><input id="rec-period" name="period" type="date" className="input" defaultValue={today.slice(0, 8) + "01"} /></div>}
      <div>
        <label className="label" htmlFor="rec-note">Note {kind === "deposit_kept" || kind === "fee" || kind === "credit" ? "(they'll see it)" : "(optional)"}</label>
        <input id="rec-note" name="note" className="input" maxLength={200} required={kind === "deposit_kept" || kind === "fee" || kind === "credit"} />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary w-full">Save</SubmitButton>
    </form>
  );
}

function TermsForm({ r }: { r: Row }) {
  const { state, onSubmit, pending } = useKeepForm(setRentTerms);
  const id = r.p.id.slice(0, 8);
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-3 gap-2 rounded-xl bg-well p-3">
      <input type="hidden" name="resident_id" value={r.p.id} />
      <div><label className="label" htmlFor={`t-rent-${id}`}>$ / month</label><input id={`t-rent-${id}`} name="rent_override" inputMode="decimal" className="input" defaultValue={r.p.rent_override ?? ""} placeholder={r.monthly ? String(r.monthly) : "0"} /></div>
      <div><label className="label" htmlFor={`t-in-${id}`}>Moved in</label><input id={`t-in-${id}`} name="move_in" type="date" className="input" defaultValue={r.p.move_in ?? ""} /></div>
      <div><label className="label" htmlFor={`t-out-${id}`}>Moves out</label><input id={`t-out-${id}`} name="move_out" type="date" className="input" defaultValue={r.p.move_out ?? ""} /></div>
      <p className="col-span-3 text-[11px] text-muted">Blank $ = the spot&apos;s price. Move-in / out days prorate that month.</p>
      <div className="col-span-3 flex items-center gap-2">
        <SubmitButton pending={pending} className="btn btn-sm">Save terms</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

function SettingsForm({ s }: { s: { rent_due_day: number; rent_grace_days: number; late_fee: number; rent_auto: boolean; rent_instructions: string } }) {
  const { state, onSubmit, pending } = useKeepForm(saveRentSettings);
  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div><label className="label" htmlFor="rs-due">Due day</label><input id="rs-due" name="rent_due_day" type="number" min={1} max={28} className="input" defaultValue={s.rent_due_day} /></div>
        <div><label className="label" htmlFor="rs-grace">Grace days</label><input id="rs-grace" name="rent_grace_days" type="number" min={0} max={27} className="input" defaultValue={s.rent_grace_days} /></div>
        <div><label className="label" htmlFor="rs-fee">Late fee $</label><input id="rs-fee" name="late_fee" inputMode="decimal" className="input" defaultValue={s.late_fee || ""} placeholder="0" /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="rent_auto" defaultChecked={s.rent_auto} className="h-5 w-5 accent-[var(--lime)]" /> Post everyone&apos;s rent automatically on the 1st, with reminders 3 days before, on the day, and when late</label>
      <div>
        <label className="label" htmlFor="rs-how">How to pay — residents see this</label>
        <textarea id="rs-how" name="rent_instructions" rows={4} className="input" maxLength={1000} defaultValue={s.rent_instructions} placeholder={"Zelle: house@example.com\nVenmo: @artist-house\nCash: hand it to Marik"} />
        <p className="mt-1 text-[11px] text-muted">Handles and names only — never card or bank account numbers.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary">Save settings</SubmitButton>
    </form>
  );
}

