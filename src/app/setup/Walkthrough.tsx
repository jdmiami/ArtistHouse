"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { AvatarPicker } from "@/components/AvatarPicker";
import { InviteCode, useInvite } from "@/components/InviteQR";
import { tourKey } from "@/components/Tour";
import { saveCommandments } from "@/app/life-actions";
import { saveRentSettings } from "@/app/rent-actions";
import { addStarterQuests, finishSetup, reachSetupStep, saveSetupLook, saveSetupSpots, type SpotDraft } from "@/app/setup-actions";
import { DOW, residencyLabel, type Point } from "@/lib/commandments";
import { kindOf, priceRange, UNIT_KINDS, usd } from "@/lib/housing";
import { haptic } from "@/lib/native";
import { isNetworkError } from "@/lib/offlineQueue";
import { SETUP_STEPS, STARTER_QUESTS } from "@/lib/setup";
import { Step } from "./Step";

type Props = {
  startAt: number;
  me: { handle: string; name: string; unit_id: string | null; pays: boolean; avatar: { style: string; seed: string; bg: string } };
  rules: { text: string; list: { emoji: string; title: string; points: Point[] }[]; closing: string | null; dow: number; start: string; end: string; driveway: number };
  units: SpotDraft[];
  rent: { day: number; grace: number; fee: number; auto: boolean; how: string };
  onBoard: string[];
  questCount: number;
};
type Result = { ok?: string; error?: string } | undefined | void;
/** What every step gets: its place in the walkthrough, and one way to save and move on. */
type Nav = { i: number; pending: boolean; error: string | null; onBack?: () => void; onSkip: () => void; onLater: () => void; save: (work: () => Promise<Result>) => void };

export function Walkthrough(p: Props) {
  const [i, setI] = useState(p.startAt);
  // Changing one thing from the last page's summary comes straight back to it.
  const [fixing, setFixing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const last = SETUP_STEPS.length - 1;
  const go = (to: number, fix = false) => {
    setError(null);
    setFixing(fix);
    setI(to);
    haptic();
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      document.getElementById("step-title")?.focus({ preventScroll: true });
    });
  };
  const attempt = async (work: () => Promise<Result>) => {
    try {
      const r = await work();
      if (!r?.error) return true;
      setError(r.error);
    } catch (e) {
      if (!isNetworkError(e)) throw e;
      setError("Couldn't reach the house. Try again when you have signal.");
    }
    haptic("heavy");
    return false;
  };
  const forward = (work?: () => Promise<Result>) =>
    start(async () => {
      setError(null);
      if (work && !(await attempt(work))) return;
      const to = fixing ? last : i + 1;
      if (await attempt(() => reachSetupStep(SETUP_STEPS[to].id))) go(to);
    });

  const nav: Nav = { i, pending, error, onBack: fixing ? () => go(last) : i > 1 ? () => go(i - 1) : undefined, onSkip: () => forward(), onLater: () => router.push("/"), save: forward };
  switch (SETUP_STEPS[i].id) {
    case "look": return <Look nav={nav} me={p.me} />;
    case "rules": return <Rules nav={nav} rules={p.rules} />;
    case "spots": return <Spots nav={nav} units={p.units} me={p.me} />;
    case "rent": return <Rent nav={nav} rent={p.rent} />;
    case "quests": return <Quests nav={nav} onBoard={p.onBoard} />;
    default: return <Open nav={nav} p={p} change={(to) => go(to, true)} finish={() => start(async () => { await attempt(finishSetup); })} />;
  }
}

const nav2step = ({ i, pending, error, onBack, onSkip, onLater }: Nav) => ({ i, pending, error, onBack, onSkip, onLater });
const submit = (fn: (f: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  fn(new FormData(e.currentTarget));
};

// ---------------- 2. Character ----------------

function Look({ nav, me }: { nav: Nav; me: Props["me"] }) {
  return (
    <Step {...nav2step(nav)} intro={`Hi ${me.name.split(" ")[0]}. This is the face people tap, chat with and see on the map.`} onSubmit={submit((f) => nav.save(() => saveSetupLook(f)))}>
      <div className="card p-4 sm:p-5"><AvatarPicker initial={me.avatar} /></div>
    </Step>
  );
}

// ---------------- 3. House rules ----------------

type Rule = { key: string; emoji: string; title: string; body: string };
/** Points as plain lines; a line that starts with a dash belongs to the line above it. */
const toBody = (points: Point[]) => points.flatMap((p) => [p.text, ...p.sub.map((s) => `- ${s}`)]).join("\n");
const toText = (rules: Rule[], closing: string | null) =>
  rules
    .map((r) => {
      const lines = r.body.split("\n").filter((l) => l.trim()).map((l) => (/^\s*[-–•]/.test(l) ? `  - ${l.replace(/^\s*[-–•]\s*/, "")}` : `- ${l.trim()}`));
      return [`# ${r.title.replace(/\|/g, "/").trim()} | ${r.emoji.replace(/\|/g, "").trim()}`, ...lines].join("\n");
    })
    .join("\n\n") + (closing ? `\n\n${closing}` : "");

function Rules({ nav, rules }: { nav: Nav; rules: Props["rules"] }) {
  const [list, setList] = useState<Rule[]>(() => rules.list.map((c, k) => ({ key: `r${k}`, emoji: c.emoji, title: c.title, body: toBody(c.points) })));
  const [touched, setTouched] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [dow, setDow] = useState(rules.dow);
  // The words can name a night of their own ("Meeting Wednesdays"): point it out when it no longer matches.
  const clash = list.findIndex((r) => /residen|meeting/i.test(r.body) && !r.body.includes(DOW[dow]) && DOW.some((d) => r.body.includes(d)));
  const change = (key: string, patch: Partial<Rule>) => {
    setTouched(true);
    setList((l) => l.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };
  const add = () => {
    const key = `n${Date.now()}`;
    setTouched(true);
    setList((l) => [...l, { key, emoji: "✨", title: "", body: "" }]);
    setEditing(key);
  };
  return (
    <Step
      {...nav2step(nav)}
      intro={`The ${list.length} commandments everyone agrees to before they move in. Read them, and change any that aren't right.`}
      onSubmit={submit((f) =>
        nav.save(async () => {
          const blank = list.find((r) => !r.title.trim());
          if (blank) {
            setEditing(blank.key);
            return { error: "Give every commandment a title, or remove it." };
          }
          // Untouched words go back exactly as they were, so nobody is asked to agree again.
          const text = touched ? toText(list, rules.closing) : rules.text;
          if (text.length > 8000) return { error: "That's too long. Shorten a few of the commandments." };
          const end = String(f.get("end"));
          return saveCommandments(text, { dow: Number(f.get("dow")), start: String(f.get("start")), end: end === "00:00" ? "24:00" : end }, Number(f.get("driveway")));
        }),
      )}
    >
      <ol className="card divide-y divide-line">
        {list.map((r, k) => (
          <li key={r.key} id={r.key} className="p-4">
            {editing === r.key ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input aria-label="Emoji" className="input !w-16 text-center text-xl" value={r.emoji} maxLength={8} onChange={(e) => change(r.key, { emoji: e.target.value })} />
                  <input aria-label="Title" className="input flex-1" value={r.title} maxLength={80} placeholder="Quiet hours" onChange={(e) => change(r.key, { title: e.target.value })} />
                </div>
                <div>
                  <textarea aria-label="What it means" className="input" rows={Math.min(9, Math.max(4, r.body.split("\n").length + 2))} value={r.body} maxLength={2000} placeholder="One point per line" onChange={(e) => change(r.key, { body: e.target.value })} />
                  <p className="mt-1 text-xs text-muted">One point per line. Start a line with a dash to tuck it under the one above.</p>
                </div>
                <div className="flex gap-2">
                  {list.length > 1 && (
                    <button type="button" className="btn btn-ghost btn-sm text-red" onClick={() => { setTouched(true); setList((l) => l.filter((x) => x.key !== r.key)); setEditing(null); }}><Trash2 size={14} /> Remove</button>
                  )}
                  <button type="button" className="btn btn-sm ml-auto" onClick={() => setEditing(null)}><Check size={14} /> Done</button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <span className="text-2xl leading-none">{r.emoji}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold">{k + 1}. {r.title || "Untitled"}</h2>
                  <ul className="mt-1 space-y-1 text-sm text-muted">
                    {r.body.split("\n").filter((l) => l.trim()).map((l, n) => <li key={n} className={/^\s*[-–•]/.test(l) ? "pl-4" : ""}>{l.replace(/^\s*[-–•]\s*/, "")}</li>)}
                  </ul>
                </div>
                <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => setEditing(r.key)} aria-label={`Edit ${r.title || "untitled"}`}><Pencil size={14} /></button>
              </div>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="btn w-full" onClick={add}><Plus size={16} /> Add a commandment</button>

      <fieldset className="card space-y-4 p-4">
        <legend className="sr-only">Residency night and driveway</legend>
        <div>
          <label className="label" htmlFor="dow">Residency night</label>
          <select id="dow" name="dow" className="input" value={dow} onChange={(e) => setDow(Number(e.target.value))}>{DOW.map((d, n) => <option key={d} value={n}>{d}</option>)}</select>
          {clash >= 0 && <p className="mt-2 text-sm text-amber">Commandment {clash + 1} still names another day. <button type="button" className="font-semibold underline" onClick={() => { setEditing(list[clash].key); requestAnimationFrame(() => document.getElementById(list[clash].key)?.scrollIntoView({ block: "center" })); }}>Edit it</button></p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="start">Starts</label><input id="start" name="start" type="time" required className="input" defaultValue={rules.start} /></div>
          <div><label className="label" htmlFor="end">Ends</label><input id="end" name="end" type="time" required className="input" defaultValue={rules.end === "24:00" ? "00:00" : rules.end} /></div>
        </div>
        <div>
          <label className="label" htmlFor="driveway">Cars the driveway fits</label>
          <input id="driveway" name="driveway" type="number" inputMode="numeric" min={0} max={20} required className="input" defaultValue={rules.driveway} />
        </div>
      </fieldset>
    </Step>
  );
}

// ---------------- 4. Rooms & spots ----------------

const digits = (v: string) => Number(v.replace(/\D/g, "").slice(0, 6));

function Spots({ nav, units, me }: { nav: Nav; units: SpotDraft[]; me: Props["me"] }) {
  const [list, setList] = useState<SpotDraft[]>(units);
  const [editing, setEditing] = useState<string | null>(null);
  const [mine, setMine] = useState(me.unit_id ?? "");
  const [pays, setPays] = useState(me.pays);
  const change = (id: string, patch: Partial<SpotDraft>) => setList((l) => l.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  const remove = (id: string) => {
    setList((l) => l.filter((u) => u.id !== id));
    if (mine === id) setMine("");
    setEditing(null);
  };
  const add = () => {
    const id = crypto.randomUUID();
    setList((l) => [...l, { id, name: "", kind: "room", price: 0, deposit: null }]);
    setEditing(id);
  };
  const home = list.find((u) => u.id === mine);
  return (
    <Step
      {...nav2step(nav)}
      intro="Everywhere someone can live, and the rent per month. Residents pick theirs when they join, and applicants see what's open."
      onSubmit={submit(() =>
        nav.save(async () => {
          const blank = list.find((u) => !u.name.trim());
          if (blank) {
            setEditing(blank.id);
            return { error: "Give every spot a name, or remove it." };
          }
          return saveSetupSpots(list, mine || null, pays);
        }),
      )}
    >
      {list.length > 0 && (
        <ul className="card divide-y divide-line">
          {list.map((u) => (
            <li key={u.id} className="p-3">
              <div className="flex items-center gap-2">
                <span className="text-xl" aria-hidden>{kindOf(u.kind).emoji}</span>
                <span className="min-w-0 flex-1 font-semibold leading-snug [overflow-wrap:anywhere]">{u.name || "New spot"}</span>
                <span className="text-muted">$</span>
                <input aria-label={`${u.name || "New spot"}: rent per month in dollars`} inputMode="numeric" className="input !w-[5.5rem] !px-2 text-right" value={u.price || ""} placeholder="0" onChange={(e) => change(u.id, { price: digits(e.target.value) })} />
                <button type="button" className="btn btn-ghost btn-sm shrink-0" aria-expanded={editing === u.id} aria-label={`Edit ${u.name || "new spot"}`} onClick={() => setEditing(editing === u.id ? null : u.id)}>{editing === u.id ? <Check size={14} /> : <Pencil size={14} />}</button>
              </div>
              {editing === u.id && (
                <div className="mt-3 space-y-3 border-t border-dashed border-line pt-3">
                  <div><label className="label" htmlFor={`n-${u.id}`}>Name</label><input id={`n-${u.id}`} className="input" value={u.name} maxLength={60} placeholder="Garden room" onChange={(e) => change(u.id, { name: e.target.value })} /></div>
                  <div><label className="label" htmlFor={`k-${u.id}`}>Kind</label><select id={`k-${u.id}`} className="input" value={u.kind} onChange={(e) => change(u.id, { kind: e.target.value })}>{UNIT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></div>
                  <div>
                    <label className="label" htmlFor={`d-${u.id}`}>Deposit $</label>
                    <input id={`d-${u.id}`} inputMode="numeric" className="input" value={u.deposit ?? ""} placeholder={u.price ? String(u.price) : "One month"} onChange={(e) => change(u.id, { deposit: e.target.value.trim() === "" ? null : digits(e.target.value) })} />
                    <p className="mt-1 text-xs text-muted">Empty means one month&apos;s rent. Type 0 for none.</p>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm text-red" onClick={() => remove(u.id)}><Trash2 size={14} /> Remove this spot</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn w-full" onClick={add}><Plus size={16} /> Add a spot</button>

      <div className="card space-y-4 p-4">
        <div>
          <label className="label" htmlFor="mine">Where do you live?</label>
          <select id="mine" className="input" value={mine} onChange={(e) => setMine(e.target.value)}>
            <option value="">Not in one of these</option>
            {list.filter((u) => u.name.trim()).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        {home && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={pays} onChange={(e) => setPays(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--lime)]" />
            <span>I pay rent for it{home.price ? ` (${usd(home.price)} a month)` : ""}. <span className="text-muted">Untick it and the house never bills you.</span></span>
          </label>
        )}
      </div>
    </Step>
  );
}

// ---------------- 5. Rent ----------------

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

function Rent({ nav, rent }: { nav: Nav; rent: Props["rent"] }) {
  const [day, setDay] = useState(rent.day);
  const [grace, setGrace] = useState(rent.grace);
  const [fee, setFee] = useState(rent.fee ? String(rent.fee) : "");
  return (
    <Step {...nav2step(nav)} intro="When rent is due and how people pay you. The app keeps the record; the money goes to you directly." onSubmit={submit((f) => nav.save(() => saveRentSettings(undefined, f)))}>
      <div className="card space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="rent_due_day">Due on the</label>
            <select id="rent_due_day" name="rent_due_day" className="input" value={day} onChange={(e) => setDay(Number(e.target.value))}>{Array.from({ length: 28 }, (_, k) => <option key={k} value={k + 1}>{nth(k + 1)}</option>)}</select>
          </div>
          <div>
            <label className="label" htmlFor="rent_grace_days">Days of grace</label>
            <select id="rent_grace_days" name="rent_grace_days" className="input" value={grace} onChange={(e) => setGrace(Number(e.target.value))}>{Array.from({ length: 28 }, (_, k) => <option key={k} value={k}>{k || "None"}</option>)}</select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="late_fee">Late fee $</label>
          <input id="late_fee" name="late_fee" inputMode="decimal" className="input" value={fee} placeholder="0" onChange={(e) => setFee(e.target.value)} />
        </div>
        <p className="border-l-[3px] border-lime pl-3 text-sm">
          Due on the {nth(day)} each month. {grace ? `After ${grace} day${grace > 1 ? "s" : ""} of grace` : "The next day"} it shows as late{Number(fee) > 0 ? ` and ${usd(Number(fee))} is added` : ", with no fee"}.
        </p>
      </div>
      <label className="card flex items-start gap-3 p-4 text-sm">
        <input type="checkbox" name="rent_auto" defaultChecked={rent.auto} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--lime)]" />
        <span><b>Post rent and remind people for me</b><span className="block text-muted">A reminder 3 days before, on the day, and when it&apos;s late.</span></span>
      </label>
      <div>
        <label className="label" htmlFor="rent_instructions">How to pay you</label>
        <textarea id="rent_instructions" name="rent_instructions" rows={4} maxLength={1000} className="input" defaultValue={rent.how} placeholder={"Zelle: house@example.com\nVenmo: @artist-house\nCash: hand it to a host"} />
        <p className="mt-1 text-xs text-muted">Residents see this on their rent page. Handles and names only, never card or bank account numbers.</p>
      </div>
    </Step>
  );
}

// ---------------- 6. First quests ----------------

const EVERY: Record<string, string> = { daily: "every day", weekly: "every week", biweekly: "every 2 weeks", monthly: "every month", none: "one time" };
const fmtMin = (m: number) => (m < 60 ? `${m} min` : `${m / 60} h`);

function Quests({ nav, onBoard }: { nav: Nav; onBoard: string[] }) {
  const [on, setOn] = useState(() => new Set(STARTER_QUESTS.map((q) => q.title)));
  const toggle = (t: string) => setOn((s) => { const out = new Set(s); if (!out.delete(t)) out.add(t); return out; });
  const fresh = STARTER_QUESTS.filter((q) => on.has(q.title) && !onBoard.includes(q.title));
  return (
    <Step
      {...nav2step(nav)}
      intro="Chores and fixes are quests: anyone grabs one, does it, and the hours count. Start with these, untick what you don't need."
      next={fresh.length ? `Add ${fresh.length} quest${fresh.length > 1 ? "s" : ""}` : "Continue"}
      onSubmit={submit(() => nav.save(() => addStarterQuests(fresh.map((q) => q.title))))}
    >
      <ul className="card divide-y divide-line">
        {STARTER_QUESTS.map((q) => {
          const there = onBoard.includes(q.title);
          return (
            <li key={q.title}>
              <label className="flex cursor-pointer items-center gap-3 p-3">
                <input type="checkbox" checked={there || on.has(q.title)} disabled={there} onChange={() => toggle(q.title)} className="h-5 w-5 shrink-0 accent-[var(--lime)]" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{q.title}</span>
                  <span className="block text-xs text-muted">{there ? "On the board" : `${fmtMin(q.est_minutes)}, ${EVERY[q.recurrence]}`}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </Step>
  );
}

// ---------------- 7. Open the doors ----------------

function Open({ nav, p, change, finish }: { nav: Nav; p: Props; change: (i: number) => void; finish: () => void }) {
  const { inv, msg, pending, make, copy, share } = useInvite(7);
  const at = (id: string) => SETUP_STEPS.findIndex((s) => s.id === id);
  const home = p.units.find((u) => u.id === p.me.unit_id);
  const recap: [string, string, string][] = [
    ["rules", "Rules", `${p.rules.list.length} commandments. Residency night: ${residencyLabel({ residency_dow: p.rules.dow, residency_start: p.rules.start, residency_end: p.rules.end })}`],
    ["spots", "Spots", p.units.length ? `${p.units.length} at ${priceRange(p.units.map((u) => u.price))} a month${home ? `, you're in ${home.name}` : ""}` : "None yet"],
    ["rent", "Rent", `Due on the ${nth(p.rent.day)}${p.rent.how ? "" : ", no way to pay added yet"}`],
    ["quests", "Quests", p.questCount ? `${p.questCount} on the board` : "None yet"],
  ];
  const open = (tour: boolean) => {
    // "Show me around" leaves the app tour waiting for them on the Hub.
    try {
      if (tour) localStorage.removeItem(tourKey(p.me.handle));
      else localStorage.setItem(tourKey(p.me.handle), "1");
    } catch {}
    haptic();
    finish();
  };
  return (
    <Step
      {...nav2step(nav)}
      intro="The house is ready for people. Send this to everyone who already lives here."
      footer={
        <div className="space-y-2">
          <div className="flex gap-2">
            <button type="button" onClick={nav.onBack} className="btn" aria-label="Back"><ArrowLeft size={18} /></button>
            <button type="button" className="btn btn-primary flex-1" disabled={nav.pending} onClick={() => open(false)}>{nav.pending ? "Opening…" : "Open the house 🔑"}</button>
          </div>
          <p className="text-center"><button type="button" className="tap-link text-sm font-semibold text-lime" disabled={nav.pending} onClick={() => open(true)}>Open it and show me around the app</button></p>
        </div>
      }
    >
      <div className="card tape mt-8 p-5 pt-7 text-center">
        <span className="stamp stamp-in absolute -top-3 right-3 bg-panel text-pink">Ready</span>
        {inv || pending ? (
          <>
            <InviteCode inv={inv} pending={pending} />
            <p className="mt-3 text-sm text-muted">They scan it with their phone camera. It works for 7 days.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className="btn btn-primary" onClick={share} disabled={!inv}><Share2 size={16} /> Send link</button>
              <button type="button" className="btn" onClick={copy} disabled={!inv}><Copy size={16} /> Copy</button>
            </div>
          </>
        ) : (
          <>
            <p className="marker text-xl">Invite your housemates</p>
            <p className="mt-1 text-sm text-muted">One link and QR code for everyone. You approve each person before they&apos;re in.</p>
            <button type="button" className="btn btn-primary mt-4 w-full" onClick={() => make()}>Make the invite</button>
          </>
        )}
        {msg && <p role="status" className="mt-3 break-all text-sm text-lime">{msg}</p>}
      </div>

      <ol className="space-y-3 text-sm">
        {["They make a character, agree to the commandments and pick their spot.", "You get a request on the Residents page and approve them.", "Once everyone's in, open residency applications from Housing."].map((t, k) => (
          <li key={k} className="flex gap-3"><span className="marker w-5 shrink-0 text-lg leading-none text-lime">{k + 1}</span><span>{t}</span></li>
        ))}
      </ol>

      <dl className="card divide-y divide-line text-sm">
        {recap.map(([id, k, v]) => (
          <div key={id} className="flex items-center gap-3 px-4 py-2">
            <dt className="w-14 shrink-0 text-muted">{k}</dt>
            <dd className="min-w-0 flex-1">{v}</dd>
            <button type="button" className="tap-link shrink-0 font-semibold text-lime" onClick={() => change(at(id))} aria-label={`Change ${k.toLowerCase()}`}>Change</button>
          </div>
        ))}
      </dl>
    </Step>
  );
}
