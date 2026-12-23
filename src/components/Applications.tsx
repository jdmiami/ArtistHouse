"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Phone, Trash2, X } from "lucide-react";
import { approveApplicant, declineApplicant, deleteDeclined, reviewApplicant } from "@/app/join-actions";
import { Avatar } from "./Avatar";
import { haptic } from "@/lib/native";
import { DECLINED_DAYS, incomeMid, kindOf, usd, VIBE_QUESTIONS, VIBE_SLIDERS, type Application, type Unit, type Verdict } from "@/lib/housing";

type A = {
  id: string;
  name: string;
  practice: string | null;
  avatar_style: string;
  avatar_seed: string;
  avatar_bg: string;
  weekly_commitment_hours: number;
  unit_id: string | null;
  application: Application | null;
  applied_at: string | null;
};
type SpotInfo = { unit: Unit; free: boolean; living: { id: string }[] };

const ago = (iso: string | null) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};

type Gone = { id: string; name: string; practice: string | null; on: string; goes: string };

export function Applications({ people, declined, spots, open }: { people: A[]; declined: Gone[]; spots: SpotInfo[]; open: boolean }) {
  const residents = people.filter((p) => p.application?.type !== "applicant");
  const applicants = people.filter((p) => p.application?.type === "applicant");
  if (!people.length && !declined.length) return null;
  return (
    <section id="applications" className="scroll-mt-20 space-y-3">
      {residents.length > 0 && (
        <div className="card p-4">
          <h2 className="marker mb-1 text-2xl leading-tight">Setting up · {residents.length}</h2>
          <p className="mb-3 text-xs text-muted">People who say they live here. Check the spot and approve.</p>
          <div className="space-y-3">{residents.map((p) => <ResidentRow key={p.id} p={p} spots={spots} />)}</div>
        </div>
      )}
      {applicants.length > 0 && (
        <div className="card p-4">
          <h2 className="marker mb-1 text-2xl leading-tight">Residency applications · {applicants.length}</h2>
          <p className="mb-3 text-xs text-muted">Only hosts see this. Score each part, book a vibe check call, then offer a spot.{!open && " Applications are closed for new people right now."}</p>
          <div className="space-y-3">{applicants.map((p) => <ApplicantCard key={p.id} p={p} spots={spots} />)}</div>
        </div>
      )}
      {declined.length > 0 && (
        <details className="card p-4">
          <summary className="cursor-pointer text-sm font-semibold">Declined · {declined.length}</summary>
          <p className="mb-3 mt-2 text-xs text-muted">Each one deletes itself {DECLINED_DAYS} days after you decline it, with everything they sent. Or delete it now.</p>
          <ul className="space-y-2">{declined.map((d) => <DeclinedRow key={d.id} d={d} />)}</ul>
        </details>
      )}
    </section>
  );
}

function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const run = (fn: () => Promise<{ ok?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setMsg(r);
      haptic(r.error ? "heavy" : "light");
      router.refresh();
    });
  return { pending, msg, run };
}

function DeclinedRow({ d }: { d: Gone }) {
  const { pending, msg, run } = useAct();
  const [sure, setSure] = useState(false);
  return (
    <li className="tile flex items-center gap-3 p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{d.name}</p>
        <p className="truncate text-xs text-muted">Declined {d.on} · deletes itself {d.goes}</p>
        {msg?.error && <p className="text-xs text-red">{msg.error}</p>}
      </div>
      <button disabled={pending} onClick={() => (sure ? run(() => deleteDeclined(d.id)) : setSure(true))} aria-label={sure ? `Yes, delete ${d.name}'s application` : `Delete ${d.name}'s application`} className="btn btn-sm shrink-0 text-red">
        <Trash2 size={14} /> {sure ? "Yes, delete" : "Delete"}
      </button>
    </li>
  );
}

function SpotSelect({ spots, value, onChange, prefer }: { spots: SpotInfo[]; value: string; onChange: (v: string) => void; prefer?: string[] }) {
  const sorted = [...spots].sort((a, b) => Number(prefer?.includes(b.unit.kind)) - Number(prefer?.includes(a.unit.kind)) || Number(b.free) - Number(a.free));
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Spot">
      <option value="">No spot yet</option>
      {sorted.map((s) => (
        <option key={s.unit.id} value={s.unit.id}>
          {kindOf(s.unit.kind).emoji} {s.unit.name} · {usd(s.unit.price_month)}{s.free ? " · free" : ` · ${s.living.length} living here`}
        </option>
      ))}
    </select>
  );
}

function ResidentRow({ p, spots }: { p: A; spots: SpotInfo[] }) {
  const { pending, msg, run } = useAct();
  const [unit, setUnit] = useState(p.unit_id ?? "");
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const app = p.application ?? {};
  return (
    <div data-person={p.name} className="tile p-3">
      <div className="flex items-center gap-3">
        <Avatar r={p} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{p.name}</p>
          <p className="truncate text-xs text-muted" suppressHydrationWarning>{p.practice}{app.invited_by ? ` · invited by ${app.invited_by}` : ""} · {ago(p.applied_at)}</p>
        </div>
      </div>
      {app.about && <p className="mt-2 line-clamp-3 text-sm text-muted">{app.about}</p>}
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
        <SpotSelect spots={spots} value={unit} onChange={setUnit} />
        <div className="flex gap-2">
          <button disabled={pending} onClick={() => run(() => approveApplicant(p.id, { unit_id: unit || null }))} className="btn btn-primary flex-1 sm:flex-none"><Check size={16} /> Approve</button>
          <button disabled={pending} onClick={() => setDeclining((d) => !d)} className="btn" aria-label={`Decline ${p.name}`}><X size={16} /></button>
        </div>
      </div>
      {declining && (
        <div className="mt-2 flex gap-2">
          <input className="input flex-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for them (optional)" maxLength={500} />
          <button disabled={pending} onClick={() => run(() => declineApplicant(p.id, note))} className="btn text-red">Decline</button>
        </div>
      )}
      {msg && <p className={`mt-2 text-sm ${msg.error ? "text-red" : "text-lime"}`}>{msg.error ?? msg.ok}</p>}
    </div>
  );
}

const VERDICTS: { id: Verdict; label: string; cls: string }[] = [
  { id: "yes", label: "✓", cls: "aria-pressed:bg-lime aria-pressed:text-ink" },
  { id: "maybe", label: "?", cls: "aria-pressed:bg-amber aria-pressed:text-ink" },
  { id: "no", label: "✗", cls: "aria-pressed:bg-red aria-pressed:text-ink" },
];

function Score({ value, onPick, label }: { value?: Verdict; onPick: (v: Verdict) => void; label: string }) {
  return (
    <span className="flex items-center gap-1" role="group" aria-label={`${label} verdict`}>
      {VERDICTS.map((v) => (
        <button key={v.id} type="button" aria-pressed={value === v.id} aria-label={`${label}: ${v.id}`} onClick={() => onPick(v.id)} className={`grid h-8 w-8 place-items-center rounded-lg border border-line text-sm font-bold ${v.cls}`}>
          {v.label}
        </button>
      ))}
    </span>
  );
}

function ApplicantCard({ p, spots }: { p: A; spots: SpotInfo[] }) {
  const { pending, msg, run } = useAct();
  const app = p.application ?? {};
  const r = app.review ?? {};
  const [notes, setNotes] = useState(r.notes ?? "");
  const [call, setCall] = useState("");
  // Local time only exists in the browser: fill it in after hydration.
  useEffect(() => {
    if (!app.call_at) return;
    const t = setTimeout(() => setCall(toLocalInput(app.call_at!)), 0);
    return () => clearTimeout(t);
  }, [app.call_at]);
  const [unit, setUnit] = useState(() => spots.find((s) => s.free && app.kinds?.includes(s.unit.kind))?.unit.id ?? "");
  const [moveIn, setMoveIn] = useState(app.start ? `${app.start}-01` : "");
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const wanted = (app.kinds ?? []).map((k) => kindOf(k));
  const prices = spots.filter((s) => app.kinds?.includes(s.unit.kind)).map((s) => s.unit.price_month);
  const mid = incomeMid(app.income?.range);
  const ratio = mid && prices.length ? Math.round((Math.min(...prices) / mid) * 100) : null;
  const unitPrice = spots.find((s) => s.unit.id === unit)?.unit.price_month;

  return (
    <details data-person={p.name} className="group tile p-3" open>
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <Avatar r={p} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{p.name}</p>
          <p className="truncate text-xs text-muted" suppressHydrationWarning>{p.practice} · {ago(p.applied_at)}</p>
        </div>
        <span className="chip shrink-0">{app.stage === "call" ? "📞 call" : app.stage === "review" ? "👀 review" : "📨 new"}</span>
      </summary>

      <div className="mt-3 space-y-3 text-sm">
        {/* Residency */}
        <div className="rounded-xl bg-well p-3">
          <p className="label">Wants</p>
          <p>{wanted.map((k) => `${k.emoji} ${k.label}`).join(" · ") || "—"}</p>
          <p className="mt-1 text-xs text-muted">
            {app.start ? `From ${new Date(app.start + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric" })}` : "Flexible start"} · {app.months ?? "?"} month{app.months === 1 ? "" : "s"}
            {app.car ? ` · 🚗 ${app.car}` : ""}
            {app.referred_by ? ` · knows us via ${app.referred_by}` : ""}
          </p>
        </div>

        {/* Income */}
        <Part title="💵 Income" verdict={r.income} onPick={(v) => run(() => reviewApplicant(p.id, { income: v }))}>
          <p><b>{app.income?.range}</b>/mo · {app.income?.source}</p>
          <p className="text-xs text-muted">
            {app.income?.deposit ? "✓ Can pay first month + deposit" : "✗ Can't pay first month + deposit up front"}
            {ratio != null && <> · cheapest wanted spot ≈ <b className={ratio > 50 ? "text-red" : ratio > 35 ? "text-amber" : "text-lime"}>{ratio}%</b> of income</>}
          </p>
          {app.income?.note && <p className="mt-1 text-xs text-muted">“{app.income.note}”</p>}
        </Part>

        {/* Artistry */}
        <Part title="🎨 Artistry" verdict={r.artistry} onPick={(v) => run(() => reviewApplicant(p.id, { artistry: v }))}>
          <p><b>{app.artistry?.medium}</b>{app.artistry?.years ? ` · ${app.artistry.years} years` : ""}</p>
          {app.artistry?.project && <p className="mt-1">{app.artistry.project}</p>}
          {app.artistry?.here && <p className="mt-1 text-muted">Here: {app.artistry.here}</p>}
          {app.links && <p className="mt-1 break-all text-xs text-cyan">{app.links}</p>}
          {app.about && <p className="mt-1 text-xs text-muted">{app.about}</p>}
        </Part>

        {/* Vibe */}
        <Part title="✨ Vibe check" verdict={r.vibe} onPick={(v) => run(() => reviewApplicant(p.id, { vibe: v }))}>
          {VIBE_QUESTIONS.map((q) => (
            <div key={q.id} className="mt-1.5">
              <p className="text-xs text-muted">{q.q}</p>
              <p>{app.vibe?.answers?.[q.id] || "—"}</p>
            </div>
          ))}
          <div className="mt-2 grid gap-1">
            {VIBE_SLIDERS.map((s) => {
              const val = app.vibe?.sliders?.[s.id] ?? 3;
              return (
                <div key={s.id} className="flex items-center gap-2 text-[11px] text-muted">
                  <span className="w-24 truncate text-right">{s.left}</span>
                  <span className="relative h-1.5 flex-1 rounded-full bg-text/10"><span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pink" style={{ left: `${((val - 1) / 4) * 100}%` }} /></span>
                  <span className="w-24 truncate">{s.right}</span>
                </div>
              );
            })}
          </div>
        </Part>

        {/* Host notes + call */}
        <div className="grid gap-2">
          <label className="label" htmlFor={`notes-${p.id}`}>Host notes <span className="normal-case tracking-normal text-muted">— hosts only{r.by ? ` · last by ${r.by}` : ""}</span></label>
          <textarea id={`notes-${p.id}`} className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (r.notes ?? "") && run(() => reviewApplicant(p.id, { notes }))} maxLength={1000} />
          <div className="flex gap-2">
            <input type="datetime-local" className="input flex-1" value={call} onChange={(e) => setCall(e.target.value)} aria-label="Vibe check call time" />
            <button disabled={pending || !call} onClick={() => run(() => reviewApplicant(p.id, { call_at: new Date(call).toISOString() }))} className="btn"><Phone size={15} /> Book call</button>
          </div>
        </div>

        {/* Decide */}
        <div className="rounded-xl border border-lime/30 p-3">
          <p className="label">Offer a spot</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <SpotSelect spots={spots} value={unit} onChange={setUnit} prefer={app.kinds} />
            <input type="date" className="input" value={moveIn} onChange={(e) => setMoveIn(e.target.value)} aria-label="Move-in date" />
          </div>
          <div className="mt-2 flex gap-2">
            <button disabled={pending} onClick={() => run(() => approveApplicant(p.id, { unit_id: unit || null, move_in: moveIn || null }))} className="btn btn-primary flex-1">
              <Check size={16} /> Approve{unitPrice != null ? ` · ${usd(unitPrice)}/mo` : ""}
            </button>
            <button disabled={pending} onClick={() => setDeclining((d) => !d)} className="btn" aria-label={`Decline ${p.name}`}><X size={16} /></button>
          </div>
          {declining && (
            <div className="mt-2 flex gap-2">
              <input className="input flex-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Kind note for them (optional)" maxLength={500} />
              <button disabled={pending} onClick={() => run(() => declineApplicant(p.id, note))} className="btn text-red">Decline</button>
            </div>
          )}
        </div>
        {msg && <p className={`text-sm ${msg.error ? "text-red" : "text-lime"}`}>{msg.error ?? msg.ok}</p>}
      </div>
    </details>
  );
}

function Part({ title, verdict, onPick, children }: { title: string; verdict?: Verdict; onPick: (v: Verdict) => void; children: React.ReactNode }) {
  return (
    <div className="tile p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="font-semibold">{title}</p>
        <Score value={verdict} onPick={onPick} label={title.replace(/^\S+\s/, "")} />
      </div>
      {children}
    </div>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
