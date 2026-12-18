"use client";
import { useState, useTransition } from "react";
import { useNow } from "@/lib/useNow";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlarmClock, Check, Copy, X } from "lucide-react";
import { acceptCommandments } from "@/app/join-actions";
import { dismissAlarm, reportTrace, requestMediation, saveCommandments, setAlarm, updateMediation } from "@/app/life-actions";
import { DOW, NVC_STEPS, TOOL_LINK, needsCoolCheck, type Commandment } from "@/lib/commandments";
import { haptic } from "@/lib/native";
import { Avatar } from "./Avatar";

type R = { ok?: string; error?: string };
type P = { id: string; name: string; handle: string; avatar_style: string; avatar_seed: string; avatar_bg: string };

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
  return { pending, msg, run, setMsg };
}
const Msg = ({ m }: { m: R | null }) =>
  m ? <p role="status" className={`text-sm ${m.error ? "text-red" : "text-lime"}`}>{m.error ?? m.ok}</p> : null;

// ---------------- The cards ----------------

export function CommandmentCard({ c }: { c: Commandment }) {
  const tool = c.tool ? TOOL_LINK[c.tool] : null;
  return (
    <article className="card flex flex-col p-5">
      <div className="flex items-start gap-3">
        <span className="pixel grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pink/15 text-sm text-pink">{c.n}</span>
        <h2 className="min-w-0 flex-1 text-lg font-bold leading-snug">{c.title} <span aria-hidden>{c.emoji}</span></h2>
      </div>
      <ul className="mt-3 flex-1 space-y-2 text-[15px]">
        {c.points.map((p, i) => (
          <li key={i}>
            <p className="flex gap-2"><span aria-hidden className="text-pink">•</span><span>{p.text}</span></p>
            {p.sub.length > 0 && (
              <ul className="ml-5 mt-1 space-y-1 text-sm text-muted">
                {p.sub.map((s, j) => <li key={j} className="flex gap-2"><span aria-hidden>◦</span><span>{s}</span></li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {tool && <Link href={tool.href} className="btn btn-sm mt-4 self-start">{tool.label} →</Link>}
    </article>
  );
}

/** Shown in the app layout when the commandments changed since you last agreed (or you never did). */
export function AcceptSheet({ list, closing, version, first }: { list: Commandment[]; closing: string | null; version: number; first: boolean }) {
  const [ok, setOk] = useState<Set<number>>(new Set());
  const { pending, run } = useRun();
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const all = ok.size === list.length;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="accept-title">
      <div className="vv-fit flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-panel shadow-2xl sm:rounded-3xl">
        <div className="border-b border-line p-5">
          <p className="pixel text-[10px] text-pink">{first ? "Before you start" : "The commandments changed"}</p>
          <h2 id="accept-title" className="mt-1 text-xl font-bold">The Artist House {list.length} Commandments</h2>
          <p className="mt-1 text-sm text-muted">Read each one and tap <b>I&apos;m in</b>.</p>
        </div>
        <ol className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-5">
          {list.map((c) => {
            const yes = ok.has(c.n);
            return (
              <li key={c.n} className={`rounded-2xl border p-4 transition ${yes ? "border-lime/50 bg-lime/5" : "border-line"}`}>
                <p className="font-bold">{c.n}. {c.title} {c.emoji}</p>
                <ul className="mt-1 space-y-1 text-sm text-muted">{c.points.map((p, i) => <li key={i}>• {p.text}</li>)}</ul>
                <button
                  className={`btn btn-sm mt-3 ${yes ? "btn-primary" : ""}`}
                  aria-pressed={yes}
                  onClick={() => {
                    haptic("light");
                    setOk((s) => {
                      const n = new Set(s);
                      if (n.has(c.n)) n.delete(c.n);
                      else n.add(c.n);
                      return n;
                    });
                  }}
                >
                  {yes ? <><Check size={14} /> I&apos;m in</> : "I'm in"}
                </button>
              </li>
            );
          })}
          {closing && <p className="py-2 text-center font-bold text-pink">{closing}</p>}
        </ol>
        <div className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button className="btn btn-primary w-full" disabled={!all || pending} onClick={() => run(() => acceptCommandments(version).then(() => ({ ok: "Thank you 🖤" })), () => setGone(true))}>
            {all ? "I agree to all of them 🖤" : `${list.length - ok.size} to go`}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CommandmentsEditor({ text, dow, start, end, driveway }: { text: string; dow: number; start: string; end: string; driveway: number }) {
  const { pending, msg, run } = useRun();
  const [t, setT] = useState(text);
  const [d, setD] = useState(dow);
  const [s, setS] = useState(start);
  const [e, setE] = useState(end === "24:00" ? "00:00" : end);
  const [cars, setCars] = useState(driveway);
  return (
    <form
      className="space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(() => saveCommandments(t, { dow: d, start: s, end: e === "00:00" ? "24:00" : e }, cars));
      }}
    >
      <div>
        <label className="label" htmlFor="cm-text">The commandments</label>
        <textarea id="cm-text" className="input min-h-[18rem] font-mono text-xs leading-relaxed" value={t} onChange={(x) => setT(x.target.value)} maxLength={8000} />
        <p className="mt-1 text-xs text-muted"><code># Title | emoji</code> starts one · <code>- </code> a point · two spaces + <code>- </code> a sub-point · <code>~</code> the closing line. Changing the words asks everyone to agree again.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="cm-dow">Residency night</label>
          <select id="cm-dow" className="input" value={d} onChange={(x) => setD(Number(x.target.value))}>
            {DOW.map((n, i) => <option key={n} value={i}>{n}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="cm-start">Starts</label><input id="cm-start" type="time" className="input" value={s} onChange={(x) => setS(x.target.value)} /></div>
        <div><label className="label" htmlFor="cm-end">Ends</label><input id="cm-end" type="time" className="input" value={e} onChange={(x) => setE(x.target.value)} /></div>
        <div><label className="label" htmlFor="cm-cars">Driveway cars</label><input id="cm-cars" type="number" min={0} max={20} inputMode="numeric" className="input" value={cars} onChange={(x) => setCars(Number(x.target.value))} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <Msg m={msg} />
      </div>
    </form>
  );
}

// ---------------- 2. Leave no trace ----------------

const ALARMS = [
  { label: "Washer", min: 45, e: "🧺" },
  { label: "Dryer", min: 60, e: "🌀" },
  { label: "Oven", min: 20, e: "🍳" },
  { label: "Dishes soaking", min: 30, e: "🍽️" },
];

export function TraceTools({ zones, alarms }: { zones: { id: string; name: string; emoji: string }[]; alarms: { id: string; label: string; fire_at: string }[] }) {
  const { pending, msg, run } = useRun();
  const [zone, setZone] = useState("kitchen");
  const [note, setNote] = useState("");
  const [custom, setCustom] = useState("");
  const [mins, setMins] = useState(25);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form
        className="rounded-2xl border border-line p-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => reportTrace(zone, note), (r) => !r.error && setNote(""));
        }}
      >
        <h3 className="font-bold">Spotted a trace?</h3>
        <p className="mb-3 text-sm text-muted">It becomes a small reset quest anyone can grab. No names, no blame.</p>
        <label className="label" htmlFor="tr-zone">Where</label>
        <select id="tr-zone" className="input" value={zone} onChange={(e) => setZone(e.target.value)}>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.emoji} {z.name}</option>)}
        </select>
        <label className="label mt-3" htmlFor="tr-note">What needs a reset <span className="normal-case tracking-normal text-muted">(optional)</span></label>
        <input id="tr-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Pans on the stove" enterKeyHint="send" />
        <button className="btn btn-primary mt-3 w-full" disabled={pending}>Post a reset quest 🍃</button>
      </form>

      <div className="rounded-2xl border border-line p-4">
        <h3 className="flex items-center gap-2 font-bold"><AlarmClock size={18} /> Finish what you start</h3>
        <p className="mb-3 text-sm text-muted">We ping your phone when it&apos;s done.</p>
        <div className="grid grid-cols-2 gap-2">
          {ALARMS.map((a) => (
            <button key={a.label} className="btn btn-sm justify-start" disabled={pending} onClick={() => run(() => setAlarm(a.label, a.min))}>
              {a.e} {a.label} · {a.min}m
            </button>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => setAlarm(custom || "Timer", mins), (r) => !r.error && setCustom(""));
          }}
        >
          <input className="input min-w-0 flex-1" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Something else" maxLength={80} aria-label="Alarm label" />
          <input className="input w-20" type="number" min={1} max={600} inputMode="numeric" value={mins} onChange={(e) => setMins(Number(e.target.value))} aria-label="Minutes" />
          <button className="btn" disabled={pending}>Set</button>
        </form>
        {alarms.length > 0 && (
          <ul className="mt-3 space-y-2">
            {alarms.map((a) => <AlarmRow key={a.id} a={a} />)}
          </ul>
        )}
      </div>
      <div className="md:col-span-2"><Msg m={msg} /></div>
    </div>
  );
}

function AlarmRow({ a }: { a: { id: string; label: string; fire_at: string } }) {
  const now = useNow();
  const { pending, run } = useRun();
  const left = now == null ? null : Math.ceil((Date.parse(a.fire_at) - now) / 60_000);
  const done = left != null && left <= 0;
  return (
    <li className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${done ? "border-amber/60 bg-amber/10" : "border-line"}`}>
      <span className="min-w-0 flex-1 truncate">⏰ {a.label}</span>
      <span className="tabular-nums text-muted">{left == null ? "" : done ? "Done — go finish it" : `${left} min`}</span>
      <button className="btn btn-sm" disabled={pending} aria-label={`Clear ${a.label}`} onClick={() => run(() => dismissAlarm(a.id))}><X size={14} /></button>
    </li>
  );
}

/** A slim pill in the app shell for alarms that are running or just went off. */
export function AlarmPill({ alarms }: { alarms: { id: string; label: string; fire_at: string }[] }) {
  const now = useNow(10_000);
  if (!alarms.length || now == null) return null;
  const a = alarms[0];
  const left = Math.ceil((Date.parse(a.fire_at) - now) / 60_000);
  return (
    <Link href="/how#trace" className={`mb-3 flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm ${left <= 0 ? "animate-pulse border-amber/60 bg-amber/15" : "border-line bg-panel"}`}>
      <AlarmClock size={16} className={left <= 0 ? "text-amber" : "text-muted"} />
      <span className="min-w-0 flex-1 truncate">{a.label}{alarms.length > 1 ? ` +${alarms.length - 1}` : ""}</span>
      <span className="tabular-nums font-semibold">{left <= 0 ? "Done!" : `${left} min`}</span>
    </Link>
  );
}

// ---------------- 3. Be cool (NVC) ----------------

export function NvcBuilder() {
  const [v, setV] = useState(["", "", "", ""]);
  const [copied, setCopied] = useState(false);
  const joined = v.map((s) => s.trim()).filter(Boolean).join(" ");
  const hot = needsCoolCheck(joined);
  return (
    <div className="rounded-2xl border border-line p-4">
      <h3 className="font-bold">Say it the cool way</h3>
      <p className="mb-3 text-sm text-muted">Fill the four parts, then copy it into chat or say it in person.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {NVC_STEPS.map((s, i) => (
          <div key={s.k}>
            <label className="label" htmlFor={`nvc-${i}`}>{s.e} {s.k} <span className="normal-case tracking-normal text-muted">— {s.hint}</span></label>
            <input id={`nvc-${i}`} className="input" placeholder={s.ex} value={v[i]} maxLength={200} onChange={(e) => setV((o) => o.map((x, j) => (j === i ? e.target.value : x)))} />
          </div>
        ))}
      </div>
      {joined && (
        <div className="mt-3 rounded-xl bg-well p-3">
          <p className="text-[15px]">{joined}</p>
          {hot && <p className="mt-2 text-sm text-amber">😎 Some words may land hard. Try describing what happened and what you need instead.</p>}
          <button
            className="btn btn-sm mt-2"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(joined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              } catch {}
            }}
          >
            <Copy size={14} /> {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------- 4. Conflict resolution ----------------

type Med = { id: string; from_id: string; with_id: string | null; note: string | null; status: "open" | "scheduled" | "resolved"; scheduled_for: string | null; created_at: string };

export function MediationTools({ people, meId, host, list, founder }: { people: P[]; meId: string; host: boolean; list: Med[]; founder: string }) {
  const { pending, msg, run } = useRun();
  const [withId, setWithId] = useState("");
  const [note, setNote] = useState("");
  const byId = new Map(people.map((p) => [p.id, p]));
  const mine = list.filter((m) => m.from_id === meId && m.status !== "resolved");
  const queue = host ? list.filter((m) => m.status !== "resolved") : [];
  return (
    <div className="space-y-4">
      <form
        className="rounded-2xl border border-line p-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => requestMediation(withId || null, note), (r) => {
            if (!r.error) {
              setNote("");
              setWithId("");
            }
          });
        }}
      >
        <h3 className="font-bold">Schedule a mediated conversation</h3>
        <p className="mb-3 text-sm text-muted">Private. Only the hosts see it, and they&apos;ll set a time with {founder}.</p>
        <label className="label" htmlFor="md-with">With <span className="normal-case tracking-normal text-muted">(optional)</span></label>
        <select id="md-with" className="input" value={withId} onChange={(e) => setWithId(e.target.value)}>
          <option value="">Rather not say yet</option>
          {people.filter((p) => p.id !== meId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <label className="label mt-3" htmlFor="md-note">What it&apos;s about <span className="normal-case tracking-normal text-muted">(optional)</span></label>
        <textarea id="md-note" className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="Just the topic is enough." />
        <button className="btn btn-primary mt-3 w-full" disabled={pending}>Ask for mediation 🕊️</button>
        <div className="mt-2"><Msg m={msg} /></div>
      </form>

      {mine.length > 0 && !host && (
        <ul className="space-y-2">
          {mine.map((m) => (
            <li key={m.id} className="rounded-xl border border-line p-3 text-sm">
              🕊️ {m.with_id ? `With ${byId.get(m.with_id)?.name ?? "someone"}` : "Mediation"} — {m.status === "scheduled" && m.scheduled_for ? <b><When at={m.scheduled_for} /></b> : "waiting for a time"}
            </li>
          ))}
        </ul>
      )}

      {host && (
        <div className="rounded-2xl border border-pink/30 p-4">
          <h3 className="pixel text-xs text-pink">Hosts · requests</h3>
          {queue.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No open requests. 🕊️</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {queue.map((m) => <MediationRow key={m.id} m={m} from={byId.get(m.from_id)} other={m.with_id ? byId.get(m.with_id) : undefined} />)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function When({ at }: { at: string }) {
  const now = useNow(60_000);
  return <>{now == null ? "" : new Date(at).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</>;
}
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function MediationRow({ m, from, other }: { m: Med; from?: P; other?: P }) {
  const { pending, msg, run } = useRun();
  const mounted = useNow(60_000) != null;
  const [picked, setWhen] = useState<string | null>(null);
  const when = picked ?? (mounted && m.scheduled_for ? toLocalInput(m.scheduled_for) : "");
  return (
    <li className="rounded-xl border border-line p-3">
      <div className="flex items-center gap-2">
        {from && <Avatar r={from} size={28} />}
        <p className="min-w-0 flex-1 text-sm"><b>{from?.name ?? "Someone"}</b>{other ? <> · with <b>{other.name}</b></> : null}</p>
        <span className="chip text-[10px]">{m.status}</span>
      </div>
      {m.note && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{m.note}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input type="datetime-local" className="input w-auto" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Conversation time" />
        <button className="btn btn-sm" disabled={pending || !when} onClick={() => run(() => updateMediation(m.id, "scheduled", new Date(when).toISOString()))}>Schedule</button>
        <button className="btn btn-sm" disabled={pending} onClick={() => run(() => updateMediation(m.id, "resolved"))}>Resolved</button>
      </div>
      <div className="mt-1"><Msg m={msg} /></div>
    </li>
  );
}
