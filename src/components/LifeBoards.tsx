"use client";
import { useState, useTransition } from "react";
import { useNow } from "@/lib/useNow";
import { useRouter } from "next/navigation";
import { Car, Check, Trash2 } from "lucide-react";
import { addGuest, askToMove, checkIn, park, removeGuest, setGoal, tellGoal, unpark } from "@/app/life-actions";
import { spotLabel } from "@/lib/commandments";
import { haptic } from "@/lib/native";
import { Avatar } from "./Avatar";
import { InkBlock } from "./Zine";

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
const OUTCOME = { done: { l: "Nailed it", e: "🏆", c: "text-lime" }, partial: { l: "Progress", e: "🌗", c: "text-cyan" }, missed: { l: "Still on it", e: "🌱", c: "text-amber" } } as const;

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
      <section className="card overflow-hidden">
        <InkBlock color="ff4fd8" className="border-b-[1.5px] border-text px-5 pb-6 pt-5 sm:px-7">
          <p className="pixel text-[10px]">Artist Residency Program</p>
          <h1 className="mt-3 text-[3.1rem] !leading-[.92] sm:text-7xl">Residency night</h1>
          <p className={`stamp mt-4 !text-sm ${cd.live ? "text-red" : ""}`} suppressHydrationWarning>{cd.label || "…"}</p>
        </InkBlock>
        <div className="p-5 sm:px-7">
          <p className="font-semibold">{when}</p>
          <p className="text-sm text-muted">Goal setting, then show &amp; tell.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className={`btn ${here ? "" : "btn-primary"}`} disabled={pending || here || !cd.canCheckIn} onClick={() => run(checkIn)}>
              {here ? <><Check size={16} /> Checked in</> : "I'm here ✦"}
            </button>
            {!cd.canCheckIn && !here && <span className="text-xs text-muted">Check-in opens 30 min before.</span>}
            <div className="flex -space-x-1.5">{checkedIn.map((id) => byId.get(id)).filter(Boolean).map((p) => <Avatar key={p!.id} r={p!} size={34} />)}</div>
          </div>
          <div className="mt-2"><Msg m={msg} /></div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <GoalCard title="My goal for this night" hint="What will you show at show & tell?" week={night.week} goal={mine} tell />
        <GoalCard title="Next week's goal" hint="Set it at residency night, show it next time." week={nextWeek} goal={mineNext} />
      </section>

      <section className="card p-5">
        <h2 className="pixel mb-1 text-sm">Everyone&apos;s goals for this night</h2>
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
                {g?.outcome && <span className={`stamp mt-1 shrink-0 !text-[10px] ${OUTCOME[g.outcome].c}`}>{OUTCOME[g.outcome].l}</span>}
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
      <h2 className="marker text-[1.4rem] leading-tight">{title}</h2>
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
          <p className="border-l-[3px] border-lime py-1 pl-3 text-[17px] font-semibold leading-snug [overflow-wrap:anywhere]">{goal?.goal}</p>
          <button className="btn btn-sm mt-3" onClick={() => setEditing(true)}>Edit</button>
          {tell && goal && (
            <div className="tear mt-4 pt-3">
              <p className="label">Show &amp; tell: how did it go?</p>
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
                <div className="min-w-0 flex-1">
          <p className="marker text-[1.5rem] leading-tight [overflow-wrap:anywhere]">{g.name}</p>
          <p className="mt-0.5 text-xs text-muted">{g.arrives === g.leaves ? fmtDay(g.arrives) : `${fmtDay(g.arrives)} → ${fmtDay(g.leaves)}`} · with {h ? first(h.name) : "?"}</p>
          {g.note && <p className="text-xs text-muted">{g.note}</p>}
        </div>
        {h && <Avatar r={h} size={34} />}
        {(g.host_id === meId || host) && (
          <button className="btn btn-sm" disabled={pending} aria-label={`Remove ${g.name}`} onClick={() => run(() => removeGuest(g.id))}><Trash2 size={14} /></button>
        )}
      </li>
    );
  };
  return (
    <div className="space-y-4">
      <form
        className="card tape relative p-5"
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
        <h2 className="marker text-[1.4rem] leading-tight">Having someone over?</h2>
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
        <h2 className="pixel mb-1 text-sm">In the house now ({now.length})</h2>
        {now.length ? <ul className="divide-y divide-line">{now.map(row)}</ul> : <p className="py-2 text-sm text-muted">No guests today.</p>}
        {soon.length > 0 && (
          <>
            <h2 className="pixel mb-1 mt-5 text-sm">Coming up</h2>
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

  const who = (p: Parked, bay = false) => {
    const r = byId.get(p.resident_id);
    const me = p.resident_id === meId;
    return (
      <div key={p.resident_id} className={bay ? "space-y-2" : "flex items-center gap-3"}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {r && <Avatar r={r} size={34} />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{me ? "You" : r ? first(r.name) : "Someone"}</p>
            {p.car && <p className="truncate text-xs text-muted">{p.car}</p>}
          </div>
        </div>
        {me ? (
          <button className={`btn btn-sm ${bay ? "w-full" : ""}`} disabled={pending} onClick={() => run(unpark)}>Leave</button>
        ) : (
          <button className={`btn btn-sm ${bay ? "w-full !px-1" : ""}`} disabled={pending} onClick={() => run(() => askToMove(p.resident_id))}>Ask to move</button>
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
        <h2 className="marker text-[1.4rem] leading-tight">Driveway</h2>
        <p className="mb-4 text-xs text-muted">{driveway - slots.filter((s) => at(s).length).length} of {driveway} free. Park smart: no one gets blocked.</p>
        {/* Seen from above: painted bays either side of the lane. */}
        <div className="relative grid grid-cols-2 gap-x-7 before:absolute before:inset-y-1 before:left-1/2 before:border-l-2 before:border-dashed before:border-text/30">
          {slots.map((s, i) => {
            const p = at(s)[0];
            const line = `min-h-[7.25rem] border-text/70 border-t-[3px] p-2.5 ${i % 2 ? "border-r-[3px]" : "border-l-[3px]"} ${i >= slots.length - 2 ? "border-b-[3px]" : ""}`;
            return p ? (
              <div key={s} className={`${line} ${p.resident_id === meId ? "bg-lime/12" : "bg-text/[.04]"}`}>{who(p, true)}</div>
            ) : (
              <button key={s} disabled={pending} onClick={() => run(() => park(s, car))} className={`${line} flex flex-col items-center justify-center gap-1 active:bg-lime/15 md:hover:bg-lime/10`}>
                <span className="marker text-4xl leading-none text-text/25" aria-hidden>{i + 1}</span>
                <span className="flex items-center gap-1.5 text-sm font-bold text-lime"><Car size={15} /> Park here</span>
              </button>
            );
          })}
        </div>
      </section>

      {(["grass", "street"] as const).map((s) => (
        <section key={s} className="card p-5">
          <div className="mb-2 flex items-center gap-3">
            <h2 className="marker flex-1 text-[1.4rem] leading-tight">{spotLabel(s)}</h2>
            {mine?.spot !== s && <button className="btn btn-sm" disabled={pending} onClick={() => run(() => park(s, car))}><Car size={14} /> Park here</button>}
          </div>
          <div className="space-y-2">{at(s).length ? at(s).map((p) => who(p)) : <p className="text-sm text-muted">Nobody parked here.</p>}</div>
        </section>
      ))}
    </div>
  );
}
