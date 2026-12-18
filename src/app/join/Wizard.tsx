"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Lock } from "lucide-react";
import { submitApplication, type JoinState } from "@/app/join-actions";
import { AvatarPicker } from "@/components/AvatarPicker";
import { haptic } from "@/lib/native";
import { isNetworkError } from "@/lib/offlineQueue";
import { INCOME_RANGES, VIBE_QUESTIONS, VIBE_SLIDERS, usd, priceRange, type UnitKind } from "@/lib/housing";
import type { Point } from "@/lib/commandments";

type C = { n: number; title: string; emoji: string; points: Point[] };
type SpotOption = { id: string; name: string; price: number; emoji: string; taken: boolean };
type KindOption = { kind: UnitKind; label: string; emoji: string; prices: number[]; open: number; soon: string | null; total: number };

type Props = {
  type: "resident" | "applicant";
  houseName: string;
  welcome: string | null;
  invite?: { token: string; by: string | null } | null;
  commandments: C[];
  closing: string | null;
  residency: string;
  spots: SpotOption[];
  kinds: KindOption[];
};

const STEPS = {
  resident: [
    { id: "welcome", label: "Welcome" },
    { id: "you", label: "You & your art" },
    { id: "look", label: "Your character" },
    { id: "rules", label: "The commandments" },
    { id: "spot", label: "Your spot" },
    { id: "pin", label: "Your PIN" },
    { id: "review", label: "Check & send" },
  ],
  applicant: [
    { id: "welcome", label: "Welcome" },
    { id: "you", label: "About you" },
    { id: "art", label: "Artistry" },
    { id: "stay", label: "Your residency" },
    { id: "income", label: "Income" },
    { id: "vibe", label: "Vibe check" },
    { id: "rules", label: "The commandments" },
    { id: "look", label: "Your character" },
    { id: "pin", label: "Your PIN" },
    { id: "review", label: "Check & send" },
  ],
} as const;

const NOT_SAVED = new Set(["pin", "pin2", "invite_token", "website", "type"]);
const fmtMonth = (ym: string) => new Date(ym + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric" });

export function Wizard(p: Props) {
  const steps = STEPS[p.type];
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [snap, setSnap] = useState<Record<string, string[]>>({});
  const [accepted, setAccepted] = useState<Set<number>>(new Set());
  const [avatarKey, setAvatarKey] = useState(0);
  const [avatarInit, setAvatarInit] = useState<{ style: string; seed: string; bg: string } | undefined>();
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const draftKey = `ah-join-${p.type}`;
  const step = steps[i].id;
  const last = i === steps.length - 1;

  const [state, dispatch, pending] = useActionState<JoinState, FormData>(async (prev, f) => {
    try {
      return await submitApplication(prev, f);
    } catch (e) {
      if (isNetworkError(e)) return { error: "Couldn't reach the house — you seem to be offline. Try again when you have signal." };
      throw e;
    }
  }, undefined);

  // A server error names the step it's about: go there.
  useEffect(() => {
    if (!state?.error) return;
    const at = steps.findIndex((s) => s.id === state.step);
    const t = setTimeout(() => {
      setMsg(state.error!);
      if (at >= 0) setI(at);
    }, 0);
    return () => clearTimeout(t);
  }, [state, steps]);

  const read = () => {
    const out: Record<string, string[]> = {};
    if (!form.current) return out;
    for (const [k, v] of new FormData(form.current).entries()) if (typeof v === "string") (out[k] ??= []).push(v);
    return out;
  };

  // Restore a draft (a reload or a phone call mid-way shouldn't lose anything but the PIN).
  useEffect(() => {
    const raw = sessionStorage.getItem(draftKey);
    if (!raw || !form.current) return;
    try {
      const d = JSON.parse(raw) as { v: Record<string, string[]>; i: number };
      for (const el of Array.from(form.current.elements) as HTMLInputElement[]) {
        if (!el.name || NOT_SAVED.has(el.name) || el.name.startsWith("avatar_")) continue;
        const vals = d.v[el.name];
        if (!vals) continue;
        if (el.type === "checkbox" || el.type === "radio") el.checked = vals.includes(el.value);
        else el.value = vals[0];
      }
      const t = setTimeout(() => {
        setAccepted(new Set((d.v.accept ?? []).map(Number)));
        if (d.v.avatar_style) {
          setAvatarInit({ style: d.v.avatar_style[0], seed: d.v.avatar_seed?.[0] ?? "", bg: d.v.avatar_bg?.[0] ?? "c6ff3d" });
          setAvatarKey((k) => k + 1);
        }
        setI(Math.min(d.i, steps.length - 2));
      }, 0);
      return () => clearTimeout(t);
    } catch {}
  }, [draftKey, steps.length]);

  const save = (at = i) => {
    const v = read();
    for (const k of NOT_SAVED) delete v[k];
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ v, i: at }));
    } catch {}
  };

  const validate = (): string | null => {
    const box = form.current?.querySelector(`[data-step="${step}"]`);
    if (!box) return null;
    for (const el of Array.from(box.querySelectorAll("input,textarea,select")) as HTMLInputElement[]) {
      if (!el.checkValidity()) {
        el.reportValidity();
        el.focus();
        return "fix";
      }
    }
    if (step === "rules" && accepted.size < p.commandments.length) {
      const next = p.commandments.find((c) => !accepted.has(c.n));
      document.getElementById(`cmd-${next?.n}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return `Tap “I'm in” on all ${p.commandments.length} — ${accepted.size} so far.`;
    }
    if (step === "stay" && !read().kinds?.length) return "Pick at least one kind of spot.";
    if (step === "pin") {
      const v = read();
      if (v.pin?.[0] !== v.pin2?.[0]) return "The two PINs don't match.";
    }
    return null;
  };

  const go = (to: number) => {
    setMsg(null);
    setSnap(read());
    save(to);
    setI(to);
    haptic();
    requestAnimationFrame(() => {
      top.current?.scrollIntoView({ block: "start" });
      const first = form.current?.querySelector<HTMLElement>(`[data-step="${steps[to].id}"] [data-autofocus]`);
      if (first && window.matchMedia("(hover: hover)").matches) first.focus();
    });
  };
  const next = () => {
    const err = validate();
    if (err) {
      if (err !== "fix") setMsg(err);
      haptic("heavy");
      return;
    }
    go(i + 1);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!last) return next();
    const fd = new FormData(e.currentTarget);
    save();
    startTransition(() => dispatch(fd));
  };
  // Enter moves forward instead of sending half a form.
  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    const t = e.target as HTMLElement;
    if (e.key === "Enter" && t instanceof HTMLInputElement && !last) {
      e.preventDefault();
      next();
    }
  };

  const accept = (n: number) => {
    setAccepted((s) => {
      const out = new Set(s);
      if (out.has(n)) out.delete(n);
      else {
        out.add(n);
        haptic();
        const nextOpen = p.commandments.find((c) => c.n > n && !out.has(c.n));
        if (nextOpen) setTimeout(() => document.getElementById(`cmd-${nextOpen.n}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 180);
      }
      return out;
    });
    setMsg(null);
  };

  const v = (k: string) => snap[k]?.[0] ?? "";
  const show = (id: string) => (step === id ? "" : "hidden");
  const today = new Date();
  const months = Array.from({ length: 7 }, (_, k) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + k, 15));
    return d.toISOString().slice(0, 7);
  });

  return (
    <div ref={top} className="scroll-mt-4">
      {/* Progress */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span className="pixel text-[10px] text-lime">{steps[i].label}</span>
          <span>{i + 1} / {steps.length}</span>
        </div>
        <div className="flex gap-1" aria-hidden>
          {steps.map((s, k) => (
            <span key={s.id} className={`h-1.5 flex-1 rounded-full transition-colors ${k <= i ? "bg-lime" : "bg-text/10"}`} />
          ))}
        </div>
      </div>

      <form ref={form} onSubmit={onSubmit} onKeyDown={onKeyDown} onChange={() => save()} className="card p-5 pb-6 sm:p-6" noValidate>
        <input type="hidden" name="type" value={p.type} />
        {p.invite && <input type="hidden" name="invite_token" value={p.invite.token} />}
        {/* Honeypot: invisible to people, irresistible to bots. */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        {[...accepted].map((n) => <input key={n} type="hidden" name="accept" value={n} />)}

        {/* ---------- Welcome ---------- */}
        <section data-step="welcome" className={`${show("welcome")} space-y-4 animate-fade`}>
          {p.invite && <p className="chip border-lime/40 text-lime">✦ {p.invite.by ? `${p.invite.by} invited you` : "You're invited"}</p>}
          <h2 className="text-2xl font-bold">{p.type === "resident" ? `Welcome home to ${p.houseName}` : `Apply for a residency at ${p.houseName}`}</h2>
          <p className="text-muted">
            {p.type === "resident"
              ? "You already live here — let's put you in the app. It takes about 3 minutes."
              : "Monthly residencies for working artists. About 8 minutes: who you are, your art, your budget, and a quick vibe check."}
          </p>
          {p.welcome && <p className="whitespace-pre-line rounded-xl border border-amber/30 bg-amber/10 p-3 text-sm">{p.welcome}</p>}
          <ol className="space-y-2 text-sm">
            {steps.slice(1, -1).map((s, k) => (
              <li key={s.id} className="flex items-center gap-3"><span className="grid h-6 w-6 place-items-center rounded-full bg-text/10 text-xs font-bold">{k + 1}</span>{s.label}</li>
            ))}
          </ol>
          <p className="flex items-start gap-2 rounded-xl border border-line bg-well p-3 text-sm">
            <Lock size={16} className="mt-0.5 shrink-0 text-cyan" />
            <span>No email, no password. You pick a PIN, and a host approves you{p.type === "applicant" ? " after a vibe check call" : ""}.</span>
          </p>
        </section>

        {/* ---------- You ---------- */}
        <section data-step="you" className={`${show("you")} space-y-4 animate-fade`}>
          <div>
            <label className="label" htmlFor="name">Your name</label>
            <input id="name" name="name" className="input" required maxLength={60} autoComplete="name" placeholder="First and last" data-autofocus />
          </div>
          <div>
            <label className="label" htmlFor="practice">Your art</label>
            <input id="practice" name="practice" className="input" required maxLength={80} placeholder="Painter, ceramicist, DJ, poet…" />
            <p className="mt-1 text-xs text-muted">🎨 Commandment 1: everyone here is active in their art.</p>
          </div>
          <div>
            <label className="label" htmlFor="about">{p.type === "resident" ? "What are you working on right now?" : "A few lines about you"}</label>
            <textarea id="about" name="about" rows={3} maxLength={600} className="input" placeholder={p.type === "resident" ? "A series of large oil portraits for a show in May…" : "Where you're from, what moves you, why this house…"} />
          </div>
          <div>
            <label className="label" htmlFor="links">Portfolio / Instagram <span className="normal-case tracking-normal text-muted">— optional</span></label>
            <input id="links" name="links" className="input" maxLength={300} inputMode="url" autoCapitalize="none" placeholder="@yourname or yoursite.com" />
          </div>
          {p.type === "applicant" && (
            <div>
              <label className="label" htmlFor="referred_by">How do you know the house? <span className="normal-case tracking-normal text-muted">— optional</span></label>
              <input id="referred_by" name="referred_by" className="input" maxLength={120} placeholder="A friend, a resident, Instagram…" />
            </div>
          )}
        </section>

        {/* ---------- Artistry (applicants) ---------- */}
        {p.type === "applicant" && (
          <section data-step="art" className={`${show("art")} space-y-4 animate-fade`}>
            <p className="text-sm text-muted">Everyone here is active in their art — tell the hosts about yours.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="medium">Medium / discipline</label>
                <input id="medium" name="medium" className="input" maxLength={120} placeholder="Oil painting, sound design…" data-autofocus />
              </div>
              <div>
                <label className="label" htmlFor="years">Years practicing</label>
                <select id="years" name="years" className="input" defaultValue="">
                  <option value="">Choose…</option>
                  {["Under 1", "1–3", "3–5", "5–10", "10+"].map((y) => <option key={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="project">What are you working on now?</label>
              <textarea id="project" name="project" rows={3} maxLength={600} required className="input" placeholder="The project, where it's at, what's next" />
            </div>
            <div>
              <label className="label" htmlFor="here">What would you make or finish during your residency?</label>
              <textarea id="here" name="here" rows={3} maxLength={600} className="input" placeholder="Goals you'd bring to Wednesday residency nights" />
            </div>
          </section>
        )}

        {/* ---------- Stay (applicants) ---------- */}
        {p.type === "applicant" && (
          <section data-step="stay" className={`${show("stay")} space-y-4 animate-fade`}>
            <div>
              <span className="label">Which spots would you take? <span className="normal-case tracking-normal text-muted">— pick all that work</span></span>
              <div className="grid gap-2">
                {p.kinds.map((k) => (
                  <label key={k.kind} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-3 transition has-[:checked]:border-lime has-[:checked]:bg-lime/10">
                    <input type="checkbox" name="kinds" value={k.kind} className="h-5 w-5 shrink-0 accent-[var(--lime)]" />
                    <span className="text-2xl">{k.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{k.label}</span>
                      <span className="block text-xs text-muted">
                        {k.open ? <span className="text-lime">{k.open} open now</span> : k.soon ? <>Opens {new Date(k.soon + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</> : "Full — join the waitlist"}
                        {k.total > 1 ? ` · ${k.total} total` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right"><span className="block font-bold">{priceRange(k.prices)}</span><span className="text-[11px] text-muted">/month</span></span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="start">Start</label>
                <select id="start" name="start" className="input" defaultValue={months[1]}>
                  {months.map((m) => <option key={m} value={m}>{fmtMonth(m)}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="months">For how long</label>
                <select id="months" name="months" className="input" defaultValue="3">
                  {[1, 2, 3, 6, 9, 12].map((m) => <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}{m >= 12 ? "+" : ""}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="car">Bringing a car? <span className="normal-case tracking-normal text-muted">— optional</span></label>
              <input id="car" name="car" className="input" maxLength={60} placeholder="Make & color, so nobody gets blocked" />
            </div>
          </section>
        )}

        {/* ---------- Income (applicants) ---------- */}
        {p.type === "applicant" && (
          <section data-step="income" className={`${show("income")} space-y-4 animate-fade`}>
            <p className="text-sm text-muted">Only the hosts see this. It helps everyone pick a spot that&apos;s comfortable for you.</p>
            <div>
              <span className="label">Monthly income (after tax)</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {INCOME_RANGES.map((r) => (
                  <label key={r} className="cursor-pointer rounded-xl border border-line p-3 text-center text-sm font-semibold transition has-[:checked]:border-lime has-[:checked]:bg-lime/10 has-[:checked]:text-lime">
                    <input type="radio" name="income_range" value={r} required className="sr-only" />
                    {r}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="income_source">Where it comes from</label>
              <input id="income_source" name="income_source" className="input" required maxLength={200} placeholder="Job, art sales, commissions, grants, savings…" />
            </div>
            <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
              <input type="checkbox" name="deposit" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--lime)]" />
              <span>I can pay the first month&apos;s rent + deposit when I move in</span>
            </label>
            <div>
              <label className="label" htmlFor="income_note">Anything else the hosts should know? <span className="normal-case tracking-normal text-muted">— optional</span></label>
              <textarea id="income_note" name="income_note" rows={2} maxLength={400} className="input" placeholder="Seasonal work, a grant starting in June, work-exchange…" />
            </div>
          </section>
        )}

        {/* ---------- Vibe check (applicants) ---------- */}
        {p.type === "applicant" && (
          <section data-step="vibe" className={`${show("vibe")} space-y-5 animate-fade`}>
            <p className="text-sm text-muted">No right answers — just a feel for how you live with people. A few honest lines each.</p>
            {VIBE_QUESTIONS.map((q, k) => (
              <div key={q.id}>
                <label className="label normal-case tracking-normal text-text" htmlFor={`vibe_${q.id}`}>{q.q}</label>
                <textarea id={`vibe_${q.id}`} name={`vibe_${q.id}`} rows={2} maxLength={600} required className="input" {...(k === 0 ? { "data-autofocus": true } : {})} />
              </div>
            ))}
            <div className="space-y-4 rounded-2xl border border-line p-4">
              {VIBE_SLIDERS.map((s) => (
                <div key={s.id}>
                  <input type="range" name={`slider_${s.id}`} min={1} max={5} step={1} defaultValue={3} className="w-full accent-[var(--pink)]" aria-label={`${s.left} to ${s.right}`} />
                  <div className="flex justify-between text-xs text-muted"><span>{s.left}</span><span>{s.right}</span></div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ---------- Commandments ---------- */}
        <section data-step="rules" className={`${show("rules")} space-y-3 animate-fade`}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">The house runs on {p.commandments.length} commandments. Read each one and tap <b className="text-text">I&apos;m in</b>.</p>
            <span className={`chip shrink-0 ${accepted.size === p.commandments.length ? "border-lime/50 text-lime" : ""}`}>{accepted.size}/{p.commandments.length}</span>
          </div>
          {p.commandments.map((c) => {
            const on = accepted.has(c.n);
            return (
              <article key={c.n} id={`cmd-${c.n}`} className={`scroll-mt-24 rounded-2xl border p-4 transition ${on ? "border-lime/50 bg-lime/5" : "border-line"}`}>
                <h3 className="flex items-center gap-2 font-bold"><span className="text-2xl">{c.emoji}</span><span className="text-muted">{c.n}.</span> {c.title}</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {c.points.map((pt, k) => (
                    <li key={k}>
                      <span className="flex gap-2"><span className="text-muted">•</span><span>{pt.text}</span></span>
                      {pt.sub.length > 0 && (
                        <ul className="ml-5 mt-1 space-y-1 text-muted">{pt.sub.map((s, j) => <li key={j}>◦ {s}</li>)}</ul>
                      )}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => accept(c.n)} aria-pressed={on} className={`btn mt-3 w-full ${on ? "btn-primary" : ""}`}>
                  {on ? <><Check size={16} /> I&apos;m in</> : "I'm in"}
                </button>
              </article>
            );
          })}
          {p.closing && <p className="pixel py-2 text-center text-[11px] text-pink">{p.closing}</p>}
          <p className="text-center text-xs text-muted">Residency nights: {p.residency}</p>
        </section>

        {/* ---------- Character ---------- */}
        <section data-step="look" className={`${show("look")} space-y-3 animate-fade`}>
          <p className="text-sm text-muted">This is how the house sees you on quests, chat and the map. Change it any time.</p>
          <AvatarPicker key={avatarKey} initial={avatarInit} />
        </section>

        {/* ---------- Spot (residents) ---------- */}
        {p.type === "resident" && (
          <section data-step="spot" className={`${show("spot")} space-y-4 animate-fade`}>
            <div>
              <label className="label" htmlFor="unit_id">Where do you live here?</label>
              <select id="unit_id" name="unit_id" className="input" defaultValue="" data-autofocus>
                <option value="">Choose your spot…</option>
                {p.spots.map((s) => (
                  <option key={s.id} value={s.id}>{s.emoji} {s.name} · {usd(s.price)}/mo{s.taken ? " (someone's listed here)" : ""}</option>
                ))}
                <option value="">Somewhere else / not sure</option>
              </select>
              <p className="mt-1 text-xs text-muted">A host checks this when they approve you.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="move_in">Moved in</label>
                <input id="move_in" name="move_in" type="date" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="hours">Weekly work-exchange hours</label>
                <input id="hours" name="hours" className="input" type="number" min={0} max={60} step={0.5} defaultValue={8} inputMode="decimal" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="car">Your car <span className="normal-case tracking-normal text-muted">— optional, for the parking board</span></label>
              <input id="car" name="car" className="input" maxLength={60} placeholder="e.g. Blue Corolla" />
            </div>
          </section>
        )}

        {/* ---------- PIN ---------- */}
        <section data-step="pin" className={`${show("pin")} space-y-4 animate-fade`}>
          <p className="text-sm text-muted">You&apos;ll sign in by tapping your face on the house screen and typing this. Face ID / fingerprint can come later.</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="pin">PIN (4–8 digits)</label>
              <input id="pin" name="pin" className="input text-center text-2xl tracking-[.5em]" inputMode="numeric" pattern="\d{4,8}" type="password" autoComplete="new-password" required data-autofocus />
            </div>
            <div>
              <label className="label" htmlFor="pin2">Again</label>
              <input id="pin2" name="pin2" className="input text-center text-2xl tracking-[.5em]" inputMode="numeric" pattern="\d{4,8}" type="password" autoComplete="new-password" required />
            </div>
          </div>
        </section>

        {/* ---------- Review ---------- */}
        <section data-step="review" className={`${show("review")} space-y-3 animate-fade`}>
          <p className="text-sm text-muted">Look right? A host gets a ping and reviews it{p.type === "applicant" ? " — usually followed by a short vibe check call" : ""}.</p>
          <dl className="divide-y divide-line rounded-2xl border border-line text-sm">
            {[
              ["you", "Name", v("name")],
              ["you", "Art", v("practice")],
              ...(p.type === "applicant"
                ? [
                    ["art", "Working on", v("project")],
                    ["stay", "Spots", (snap.kinds ?? []).map((k) => p.kinds.find((x) => x.kind === k)?.label).filter(Boolean).join(", ")],
                    ["stay", "When", v("start") ? `${fmtMonth(v("start"))} · ${v("months")} mo` : ""],
                    ["income", "Income", v("income_range") ? `${v("income_range")}/mo · ${v("income_source")}` : ""],
                    ["vibe", "Vibe check", VIBE_QUESTIONS.every((q) => v(`vibe_${q.id}`)) ? "Answered ✓" : ""],
                  ]
                : [
                    ["spot", "Spot", p.spots.find((s) => s.id === v("unit_id"))?.name ?? "Not chosen"],
                    ["spot", "Hours / week", v("hours") ? `${v("hours")}h` : ""],
                  ]),
              ["rules", "Commandments", `${accepted.size} of ${p.commandments.length} agreed`],
              ["pin", "PIN", v("pin") ? "•".repeat(v("pin").length) : ""],
            ].map(([sid, k, val]) => (
              <div key={k} className="flex items-center gap-3 px-3 py-2.5">
                <dt className="w-28 shrink-0 text-muted">{k}</dt>
                <dd className="min-w-0 flex-1 truncate font-medium">{val || <span className="text-amber">missing</span>}</dd>
                <button type="button" className="tap-link shrink-0 text-xs font-semibold text-cyan" onClick={() => go(steps.findIndex((s) => s.id === sid))}>Edit</button>
              </div>
            ))}
          </dl>
        </section>

        {msg && <p role="alert" className="mt-4 rounded-xl border border-red/40 bg-red/10 p-3 text-sm text-red animate-pop">{msg}</p>}

        {/* Sticky footer: stays above the on-screen keyboard. */}
        <div className="sticky bottom-0 -mx-5 -mb-6 mt-6 flex gap-2 border-t border-line bg-panel/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-mx-6 sm:px-6">
          {i > 0 && (
            <button type="button" onClick={() => go(i - 1)} className="btn" aria-label="Back"><ArrowLeft size={18} /></button>
          )}
          <button type="submit" className="btn btn-primary flex-1" disabled={pending}>
            {last ? (pending ? "Sending…" : p.type === "applicant" ? "Send my application 📨" : "Ask to move in 🔑") : i === 0 ? <>Let&apos;s go <ArrowRight size={18} /></> : <>Next <ArrowRight size={18} /></>}
          </button>
        </div>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {p.type === "resident" ? <Link href="/join?as=applicant" className="tap-link">Not living here yet? Apply for a residency</Link> : <Link href="/join?as=resident" className="tap-link">Already live here? Set up instead</Link>}
        {" · "}
        <Link href="/login" className="tap-link text-lime">Sign in</Link>
      </p>
    </div>
  );
}
