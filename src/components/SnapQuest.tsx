"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Sparkles } from "lucide-react";
import { snapQuest } from "@/app/actions";
import { CATEGORIES, PRIORITIES, ZONES } from "@/lib/game";
import { inkOf } from "@/lib/theme";
import { haptic } from "@/lib/native";
import { Modal } from "./NewQuest";
import { shrink } from "./QuestPhotos";

const EVENT = "ah-snap";
/** Opens the snap sheet from anywhere (hub, Oracle, room page, home-screen shortcut). */
export const openSnap = (zone?: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: { zone } }));

export function SnapButton({ zone, className, children }: { zone?: string; className?: string; children?: React.ReactNode }) {
  return (
    <button type="button" className={className ?? "btn"} onClick={() => openSnap(zone)}>
      {children ?? (
        <>
          <Camera size={16} /> Snap it
        </>
      )}
    </button>
  );
}

type Draft = { title: string; description: string; zone: string; category: string; priority: string; points: number; est_minutes: number };
type Shot = { file: File; w: number; h: number; url: string };
const BLANK = (zone?: string): Draft => ({ title: "", description: "", zone: zone && ZONES.some((z) => z.id === zone) ? zone : "common", category: "repair", priority: "normal", points: 10, est_minutes: 30 });

export function SnapQuest() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"pick" | "reading" | "draft">("pick");
  const [shot, setShot] = useState<Shot | null>(null);
  const [draft, setDraft] = useState<Draft>(BLANK());
  const [who, setWho] = useState("");
  const [engine, setEngine] = useState<"ai" | "none">("none");
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const preset = useRef<string | undefined>(undefined);
  const router = useRouter();

  const begin = useCallback((zone?: string) => {
    preset.current = zone;
    setShot((s) => {
      if (s) URL.revokeObjectURL(s.url);
      return null;
    });
    setDraft(BLANK(zone));
    setWho("");
    setNote(null);
    setErr(null);
    setStep("pick");
    setOpen(true);
  }, []);

  useEffect(() => {
    const on = (e: Event) => begin((e as CustomEvent<{ zone?: string }>).detail?.zone);
    window.addEventListener(EVENT, on);
    // Home-screen "Snap a quest" shortcut lands on /?snap=1.
    const u = new URL(window.location.href);
    let t: ReturnType<typeof setTimeout> | undefined;
    if (u.searchParams.get("snap") === "1") {
      u.searchParams.delete("snap");
      window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
      t = setTimeout(() => begin(), 0);
    }
    return () => {
      window.removeEventListener(EVENT, on);
      clearTimeout(t);
    };
  }, [begin]);

  const close = useCallback(() => setOpen(false), []);

  const onFile = async (file?: File) => {
    if (!file) return;
    setErr(null);
    let small: Awaited<ReturnType<typeof shrink>>;
    try {
      small = await shrink(file);
    } catch {
      return setErr("Couldn't read that photo — try another.");
    }
    const s = { ...small, url: URL.createObjectURL(small.file) };
    setShot(s);
    setStep("reading");
    haptic("light");
    let note: string | null = null;
    try {
      if (!navigator.onLine) throw new Error("offline");
      const f = new FormData();
      f.set("photo", s.file);
      if (preset.current) f.set("zone", preset.current);
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 25_000);
      const r = await fetch("/api/snap", { method: "POST", body: f, signal: ctl.signal });
      clearTimeout(timer);
      const j = (await r.json()) as { engine?: "ai" | "none"; draft?: Draft & { confident?: boolean }; note?: string; error?: string };
      if (j.draft) {
        const d = j.draft;
        setDraft({ title: d.title, description: d.description, zone: d.zone, category: d.category, priority: d.priority, points: d.points, est_minutes: d.est_minutes });
        setEngine("ai");
        note = d.confident === false ? "Not sure what to fix here — check the title." : null;
      } else {
        setEngine("none");
        note = j.error ?? j.note ?? null;
      }
    } catch (e) {
      setEngine("none");
      note = (e as Error).message === "offline" ? "You're offline. Describe it, and post it when you're back online." : "The Oracle didn't answer — describe it yourself.";
    }
    setNote(note);
    setStep("draft");
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const post = () =>
    start(async () => {
      setErr(null);
      if (!shot) return;
      if (!draft.title.trim()) return setErr("Give it a title.");
      const f = new FormData();
      for (const [k, v] of Object.entries(draft)) f.set(k, String(v));
      f.set("assignee_id", who);
      f.set("photo", shot.file);
      f.set("width", String(shot.w));
      f.set("height", String(shot.h));
      try {
        const r = await snapQuest(f);
        if (r.error || !r.id) return setErr(r.error ?? "Couldn't post it.");
        haptic("success");
        setOpen(false);
        router.push(`/quests/${r.id}`);
      } catch {
        setErr("Couldn't post — check your connection and try again.");
      }
    });

  return (
    <Modal open={open} onClose={close} title="Snap a quest">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={library} type="file" accept="image/*" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />

      {step === "pick" && (
        <div className="space-y-3">
          <p className="text-sm text-muted">Take a photo of what needs fixing. The Oracle drafts the quest; you check it and post.</p>
          <button type="button" className="btn btn-primary min-h-16 w-full text-base" onClick={() => camera.current?.click()}>
            <Camera size={20} /> Take a photo
          </button>
          <button type="button" className="btn min-h-12 w-full" onClick={() => library.current?.click()}>
            <ImagePlus size={18} /> Choose from photos
          </button>
          {err && <p role="alert" className="text-sm text-red">{err}</p>}
        </div>
      )}

      {step !== "pick" && shot && (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-2xl bg-well">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot.url} alt="Your snapshot" className="max-h-56 w-full object-contain" />
            {step === "reading" && (
              <div className="absolute inset-0 grid place-items-center bg-black/45 text-white" role="status">
                <span className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={16} className="animate-pulse" /> The Oracle is looking…</span>
              </div>
            )}
          </div>

          {step === "draft" && (
            <>
              {engine === "ai" ? (
                <p className="flex items-center gap-1.5 text-xs text-pink"><Sparkles size={13} /> Oracle&apos;s draft — check it, then post.</p>
              ) : null}
              {note && <p role="status" className="rounded-xl border border-line bg-panel-2 p-2.5 text-xs text-muted">{note}</p>}
              <div>
                <label className="label" htmlFor="snap-title">Quest</label>
                <input id="snap-title" className="input text-base" value={draft.title} onChange={(e) => set("title", e.target.value)} maxLength={140} placeholder="Fix the dripping kitchen tap" autoFocus={engine !== "ai"} />
              </div>
              <div>
                <label className="label" htmlFor="snap-desc">Details</label>
                <textarea id="snap-desc" className="input" rows={2} value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="snap-zone">Room</label>
                  <select id="snap-zone" className="input" value={draft.zone} onChange={(e) => set("zone", e.target.value)}>
                    {ZONES.map((z) => <option key={z.id} value={z.id}>{z.emoji} {z.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="snap-cat">Type</label>
                  <select id="snap-cat" className="input" value={draft.category} onChange={(e) => set("category", e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
                  </select>
                </div>
              </div>
              <div role="radiogroup" aria-label="Priority" className="grid grid-cols-4 gap-1.5">
                {PRIORITIES.map((p) => (
                  <button key={p.id} type="button" role="radio" aria-checked={draft.priority === p.id} onClick={() => set("priority", p.id)}
                    className={`min-h-11 rounded-xl border text-sm font-semibold transition ${draft.priority === p.id ? "border-transparent text-[var(--on-accent)]" : "border-line text-muted"}`}
                    style={draft.priority === p.id ? { background: inkOf(p.color) } : undefined}>
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label" htmlFor="snap-xp">XP</label>
                  <input id="snap-xp" type="number" inputMode="numeric" min={1} max={200} className="input" value={draft.points} onChange={(e) => set("points", Number(e.target.value) || 1)} />
                </div>
                <div>
                  <label className="label" htmlFor="snap-min">Minutes</label>
                  <input id="snap-min" type="number" inputMode="numeric" min={5} step={5} className="input" value={draft.est_minutes} onChange={(e) => set("est_minutes", Number(e.target.value) || 5)} />
                </div>
                <div>
                  <label className="label" htmlFor="snap-who">Who</label>
                  <select id="snap-who" className="input" value={who} onChange={(e) => setWho(e.target.value)}>
                    <option value="">Up for grabs</option>
                    <option value="me">Me</option>
                    <option value="auto">⚖️ Fair rotation</option>
                  </select>
                </div>
              </div>
              {err && <p role="alert" className="text-sm text-red">{err}</p>}
              <div className="flex gap-2">
                <button type="button" className="btn min-h-12" onClick={() => setStep("pick")} disabled={busy}>Retake</button>
                <button type="button" className="btn btn-primary min-h-12 flex-1" onClick={post} disabled={busy || !draft.title.trim()}>{busy ? "Posting…" : "Post quest 📸"}</button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
