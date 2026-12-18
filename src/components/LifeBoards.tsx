"use client";
import { useState, useTransition } from "react";
import { useNow } from "@/lib/useNow";
import { useRouter } from "next/navigation";
import { Car, Check, Trash2 } from "lucide-react";
import { addGuest, askToMove, checkIn, park, removeGuest, setGoal, tellGoal, unpark } from "@/app/life-actions";
import { spotLabel } from "@/lib/commandments";
import { haptic } from "@/lib/native";
import { Avatar } from "./Avatar";

type R = { ok?: string; error?: string };
type P = { id: string; name: string; handle: string; avatar_style: string; avatar_seed: string; avatar_bg: string };
type Goal = { id: string; resident_id: string; week: string; goal: string; outcome: "done" | "partial" | "missed" | null; result: string | null; link: string | null };

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<R | null>(null);
  const run = (fn: () => Promise<R>, after?: (r: R) => void) =>
    start(async () => {
      const r = await fn();
      setMsg(r);
      haptic(r.error ? "heavy" : "success");
      after?.(r);
      router.refresh();
    });
  return { pending, msg, run };
}
const Msg = ({ m }: { m: R | null }) => (m ? <p role="status" className={`text-sm ${m.error ? "text-red" : "text-lime"}`}>{m.error ?? m.ok}</p> : null);
const first = (n: string) => n.split(" ")[0];
const OUTCOME = { done: { l: "Nailed it", e: "🏆", c: "bg-lime/15 text-lime" }, partial: { l: "Progress", e: "🌗", c: "bg-cyan/15 text-cyan" }, missed: { l: "Still on it", e: "🌱", c: "bg-amber/15 text-amber" } } as const;

// ---------------- Residency night ----------------

function useCountdown(startsAt: string, endsAt: string) {
  const now = useNow(30_000);
  if (now == null) return { label: "", live: false, canCheckIn: false };
  const s = Date.parse(startsAt), e = Date.parse(endsAt);
  const live = now >= s && now < e;
  const mins = Math.max(0, Math.round((s - now) / 60_000));
  const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  const label = live ? "Live now" : d ? `in ${d}d ${h}h` : h ? `in ${h}h ${m}m` : `in ${m}m`;
  return { label, live, canCheckIn: now >= s - 30 * 60_000 && now < e };
}

export function ResidencyBoard({ night, nextWeek, prev, goals, checkedIn, people, meId, when }: {
  night: { week: string; startsAt: string; endsAt: string };
  nextWeek: string;
  prev: string;
  goals: Goal[];
  checkedIn: string[];
  people: P[];
  meId: string;
  when: string;
}) {
  const { pending, msg, run } = useRun();
  const cd = useCountdown(night.startsAt, night.endsAt);
  const here = checkedIn.includes(meId);
  const mine = goals.find((g) => g.resident_id === meId && g.week === night.week);
  const mineNext = goals.find((g) => g.resident_id === meId && g.week === nextWeek);
  const tonight = goals.filter((g) => g.week === night.week);
  const last = goals.filter((g) => g.week === prev);
  const byId = new Map(people.map((p) => [p.id, p]));
  return (
    <div className="space-y-4">
      <section className={`card relative overflow-hidden p-5 sm:p-6 ${cd.live ? "border-pink/50" : ""}`}>
        <div className="pointer-events-none absolute -right-8 -top-10 h-48 w-48 rounded-full bg-pink/20 blur-3xl" />
        <p className="pixel text-[10px] text-pink">Artist Residency Program</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Residency night</h1>
        <p className="mt-1 text-muted">{when} · goal setting + show &amp; tell</p>
        <p className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${cd.live ? "animate-pulse bg-pink text-ink" : "bg-text/10"}`} suppressHydrationWarning>{cd.label || "…"}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className={`btn ${here ? "" : "btn-primary"}`} disabled={pending || here || !cd.canCheckIn} onClick={() => run(checkIn)}>
            {here ? <><Check size={16} /> Checked in</> : "I'm here ✦"}
          </button>
          {!cd.canCheckIn && !here && <span className="text-xs text-muted">Check-in opens 30 min before.</span>}
          <div className="flex -space-x-2">{checkedIn.map((id) => byId.get(id)).filter(Boolean).map((p) => <Avatar key={p!.id} r={p!} size={28} ring />)}</div>
        </div>
        <div className="mt-2"><Msg m={msg} /></div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <GoalCard title="My goal for this night" hint="What will you show at show & tell?" week={night.week} goal={mine} tell />
        <GoalCard title="Next week's goal" hint="Set it at residency night, show it next time." week={nextWeek} goal={mineNext} />
      </section>

      <section className="card p-5">
        <h2 className="pixel mb-3 text-sm text-lime">Everyone&apos;s goals for this night</h2>
        <ul className="divide-y divide-line">
          {people.map((p) => {
            const g = tonight.find((x) => x.resident_id === p.id);
            return (
              <li key={p.id} className="flex items-start gap-3 py-3">
                <Avatar r={p} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{p.name}</p>
                  <p className={`text-sm ${g ? "" : "text-muted"}`}>{g?.goal ?? "No goal yet"}</p>
                  {g?.result && <p className="mt-1 text-xs text-muted">“{g.result}”</p>}
                  {g?.link && <a className="tap-link text-xs text-cyan" href={g.link} target="_blank" rel="noopener noreferrer">See the work ↗</a>}
                </div>
                {g?.outcome && <span className={`chip shrink-0 text-[11px] ${OUTCOME[g.outcome].c}`}>{OUTCOME[g.outcome].e} {OUTCOME[g.outcome].l}</span>}
              </li>
            );
          })}
        </ul>
      </section>

      {last.length > 0 && (
        <details className="card p-5">
          <summary className="cursor-pointer text-sm font-semibold">Last week ({last.length})</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {last.map((g) => (
              <li key={g.id}><b>{first(byId.get(g.resident_id)?.name ?? "Someone")}</b>: {g.goal} {g.outcome ? OUTCOME[g.outcome].e : ""}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function GoalCard({ title, hint, week, goal, tell }: { title: string; hint: string; week: string; goal?: Goal; tell?: boolean }) {
  const { pending, msg, run } = useRun();
  const [text, setText] = useState(goal?.goal ?? "");
  const [editing, setEditing] = useState(!goal);
  const [result, setResult] = useState(goal?.result ?? "");
  const [link, setLink] = useState(goal?.link ?? "");
  return (
    <div className="card p-5">
      <h2 className="font-bold">{title}</h2>
      <p className="mb-3 text-sm text-muted">{hint}</p>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => setGoal(week, text), (r) => !r.error && setEditing(false));
          }}
        >
          <textarea className="input min-h-20" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder="Finish the first draft of the mural sketch" aria-label={title} />
          <button className="btn btn-primary mt-2 w-full" disabled={pending || !text.trim()}>Set goal 🎨</button>
        </form>
      ) : (
        <>
          <p className="rounded-xl bg-well p-3 text-[15px]">{goal?.goal}</p>
          <button className="btn btn-sm mt-2" onClick={() => setEditing(true)}>Edit</button>
          {tell && goal && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="label">Show &amp; tell — how did it go?</p>
              <input className="input" value={result} onChange={(e) => setResult(e.target.value)} maxLength={600} placeholder="A line about it (optional)" aria-label="How it went" />
              <input className="input mt-2" value={link} onChange={(e) => setLink(e.target.value)} maxLength={300} inputMode="url" placeholder="Link to the work (optional)" aria-label="Link to the work" />
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(Object.keys(OUTCOME) as (keyof typeof OUTCOME)[]).map((k) => (
                  <button key={k} className={`btn btn-sm ${goal.outcome === k ? "btn-primary" : ""}`} disabled={pending} onClick={() => run(() => tellGoal(week, k, result, link))}>
                    {OUTCOME[k].e} {OUTCOME[k].l}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      <div className="mt-2"><Msg m={msg} /></div>
    </div>
  );
}

// ---------------- Guests ----------------

type Guest = { id: string; host_id: string; name: string; arrives: string; leaves: string; note: string | null };
const fmtDay = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export function GuestBook({ guests, people, meId, host, today }: { guests: Guest[]; people: P[]; meId: string; host: boolean; today: string }) {
  const { pending, msg, run } = useRun();
  const [name, setName] = useState("");
  const [arrives, setArrives] = useState(today);
  const [leaves, setLeaves] = useState(today);
  const [note, setNote] = useState("");
  const byId = new Map(people.map((p) => [p.id, p]));
  const now = guests.filter((g) => g.arrives <= today);
  const soon = guests.filter((g) => g.arrives > today);
  const row = (g: Guest) => {
    const h = byId.get(g.host_id);
    return (
      <li key={g.id} className="flex items-center gap-3 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet/20 text-lg" aria-hidden>🚪</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{g.name}</p>
          <p className="text-xs text-muted">{g.arrives === g.leaves ? fmtDay(g.arrives) : `${fmtDay(g.arrives)} → ${fmtDay(g.leaves)}`} · host {h ? first(h.name) : "?"}</p>
          {g.note && <p className="text-xs text-muted">{g.note}</p>}
        </div>
        {h && <Avatar r={h} size={28} />}
        {(g.host_id === meId || host) && (
          <button className="btn btn-sm" disabled={pending} aria-label={`Remove ${g.name}`} onClick={() => run(() => removeGuest(g.id))}><Trash2 size={14} /></button>
        )}
      </li>
    );
  };
  return (
    <div className="space-y-4">
      <form
        className="card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addGuest(name, arrives, leaves < arrives ? arrives : leaves, note), (r) => {
            if (!r.error) {
              setName("");
              setNote("");
            }
          });
        }}
      >
        <h2 className="font-bold">Having someone over?</h2>
        <p className="mb-3 text-sm text-muted">Every guest has a host. You&apos;re fully accountable for yours.</p>
        <label className="label" htmlFor="g-name">Guest&apos;s name</label>
        <input id="g-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="off" />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="g-a">Arrives</label><input id="g-a" type="date" className="input" value={arrives} min={today} onChange={(e) => setArrives(e.target.value)} /></div>
          <div><label className="label" htmlFor="g-l">Leaves</label><input id="g-l" type="date" className="input" value={leaves} min={arrives} onChange={(e) => setLeaves(e.target.value)} /></div>
        </div>
        <label className="label mt-3" htmlFor="g-note">Note <span className="normal-case tracking-normal text-muted">(optional)</span></label>
        <input id="g-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Staying in my room · has a dog" />
        <button className="btn btn-primary mt-3 w-full" disabled={pending || !name.trim()}>I&apos;m their host</button>
        <div className="mt-2"><Msg m={msg} /></div>
      </form>

      <section className="card p-5">
        <h2 className="pixel mb-1 text-sm text-violet">In the house now ({now.length})</h2>
        {now.length ? <ul className="divide-y divide-line">{now.map(row)}</ul> : <p className="py-2 text-sm text-muted">No guests today.</p>}
        {soon.length > 0 && (
          <>
            <h2 className="pixel mb-1 mt-5 text-sm text-cyan">Coming up</h2>
            <ul className="divide-y divide-line">{soon.map(row)}</ul>
          </>
        )}
      </section>
    </div>
  );
}

// ---------------- Parking ----------------

type Parked = { resident_id: string; spot: string; car: string | null };

export function ParkingBoard({ parked, people, meId, driveway }: { parked: Parked[]; people: P[]; meId: string; driveway: number }) {
  const { pending, msg, run } = useRun();
  const mine = parked.find((p) => p.resident_id === meId);
  const [car, setCar] = useState(mine?.car ?? "");
  const byId = new Map(people.map((p) => [p.id, p]));
  const slots = Array.from({ length: driveway }, (_, i) => `d${i + 1}`);
  const at = (spot: string) => parked.filter((p) => p.spot === spot);

  const who = (p: Parked) => {
    const r = byId.get(p.resident_id);
    const me = p.resident_id === meId;
    return (
      <div key={p.resident_id} className="flex items-center gap-2">
        {r && <Avatar r={r} size={26} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{me ? "You" : r ? first(r.name) : "Someone"}</p>
          {p.car && <p className="truncate text-xs text-muted">{p.car}</p>}
        </div>
        {me ? (
          <button className="btn btn-sm" disabled={pending} onClick={() => run(unpark)}>Leave</button>
        ) : (
          <button className="btn btn-sm" disabled={pending} onClick={() => run(() => askToMove(p.resident_id))}>Ask to move</button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <section className="card p-5">
        <label className="label" htmlFor="pk-car">My car</label>
        <input id="pk-car" className="input" value={car} onChange={(e) => setCar(e.target.value)} maxLength={60} placeholder="Blue Civic" autoComplete="off" />
        <p className="mt-2 text-sm text-muted">{mine ? <>You&apos;re parked: <b>{spotLabel(mine.spot)}</b>. Tap another spot to move.</> : "Tap a free spot to park there."}</p>
        <div className="mt-1"><Msg m={msg} /></div>
      </section>

      <section className="card p-5">
        <h2 className="pixel mb-1 text-sm text-amber">Driveway · {driveway} cars</h2>
        <p className="mb-3 text-xs text-muted">Park smart: no one gets blocked.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {slots.map((s, i) => {
            const p = at(s)[0];
            return p ? (
              <div key={s} className={`rounded-2xl border p-3 ${p.resident_id === meId ? "border-lime/50 bg-lime/5" : "border-line bg-well"}`}>
                <p className="pixel mb-2 text-[10px] text-muted">{i + 1}</p>
                {who(p)}
              </div>
            ) : (
              <button key={s} disabled={pending} onClick={() => run(() => park(s, car))} className="flex min-h-[5.5rem] flex-col items-start rounded-2xl border border-dashed border-line p-3 text-left transition hover:border-lime/60 active:scale-[.98]">
                <span className="pixel text-[10px] text-muted">{i + 1}</span>
                <span className="mt-auto flex items-center gap-1 text-sm text-lime"><Car size={14} /> Park here</span>
              </button>
            );
          })}
        </div>
      </section>

      {(["grass", "street"] as const).map((s) => (
        <section key={s} className="card p-5">
          <div className="mb-2 flex items-center gap-3">
            <h2 className="pixel flex-1 text-sm text-cyan">{spotLabel(s)} ({at(s).length})</h2>
            {mine?.spot !== s && <button className="btn btn-sm" disabled={pending} onClick={() => run(() => park(s, car))}><Car size={14} /> Park here</button>}
          </div>
          <div className="space-y-2">{at(s).length ? at(s).map(who) : <p className="text-sm text-muted">Nobody.</p>}</div>
        </section>
      ))}
    </div>
  );
}
