"use client";
import { useActionState, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Minus, Plus, Play, Square, Timer } from "lucide-react";
import { discardTimer, startTimer, stopTimer } from "@/app/timer-actions";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";
import { haptic, plugin } from "@/lib/native";
import type { RunningTimer } from "@/lib/timer";

type Bridge = { timerStart?: (o: { startedAt: number; title: string }) => Promise<unknown>; timerStop?: () => Promise<unknown> };

export const openTimerSheet = () => window.dispatchEvent(new Event("ah-timer"));

const pad = (n: number) => String(n).padStart(2, "0");
export const fmtElapsed = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${pad(m % 60)}m` : `${m}m`);

// A ticking clock that only runs in the browser (the server render shows nothing, so there's no mismatch).
const tick = {
  subscribe(cb: () => void) {
    const id = setInterval(cb, 1000);
    return () => clearInterval(id);
  },
  now: () => Math.floor(Date.now() / 1000) * 1000,
  server: () => 0,
};
const useNow = () => useSyncExternalStore(tick.subscribe, tick.now, tick.server);

/** The running timer: a slim bar on every screen, a lock-screen timer in the app, and a sheet to log the time. */
export function WorkTimer({ timer }: { timer: RunningTimer | null }) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const started = timer ? Date.parse(timer.startedAt) : 0;
  const title = timer ? (timer.questTitle ?? timer.note ?? "House work") : "";

  // Mirror the server's timer on the lock screen (iPhone Live Activity / Android ongoing notification).
  useEffect(() => {
    const b = plugin<Bridge>("WidgetBridge");
    if (!b) return;
    if (timer) b.timerStart?.({ startedAt: started, title }).catch(() => {});
    else b.timerStop?.().catch(() => {});
  }, [timer, started, title]);

  useEffect(() => {
    const show = () => timer && setOpen(true);
    window.addEventListener("ah-timer", show);
    return () => window.removeEventListener("ah-timer", show);
  }, [timer]);

  if (!timer) return null;
  const elapsed = now ? now - started : 0;
  return (
    <>
      <button
        onClick={() => {
          haptic();
          setOpen(true);
        }}
        style={{ viewTransitionName: "work-timer" }}
        className="sticky top-[max(.5rem,env(safe-area-inset-top))] z-30 mb-3 flex w-full items-center gap-3 rounded-2xl border border-lime/40 bg-dock px-3 py-2 text-left shadow-[0_8px_30px_-12px_var(--lime)] backdrop-blur-xl"
        aria-label={`Work timer running: ${title}. Tap to stop and log.`}
      >
        <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lime text-ink">
          <Timer size={16} />
          <span className="absolute inset-0 animate-ping rounded-full bg-lime/40 motion-reduce:hidden" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-lg font-bold tabular-nums leading-none text-lime" suppressHydrationWarning>{now ? fmtElapsed(elapsed) : "…"}</span>
          <span className="block truncate text-xs text-muted">{title}</span>
        </span>
        <span className="btn btn-primary btn-sm pointer-events-none"><Square size={14} /> Stop</span>
      </button>
      {open && <StopSheet key={timer.startedAt} timer={timer} title={title} elapsedMin={Math.max(1, Math.round(elapsed / 60000))} onClose={() => setOpen(false)} />}
    </>
  );
}

function StopSheet({ timer, title, elapsedMin, onClose }: { timer: RunningTimer; title: string; elapsedMin: number; onClose: () => void }) {
  // Round to the nearest 5 minutes; people can nudge it before saving.
  const [minutes, setMinutes] = useState(Math.min(960, Math.max(5, Math.round(elapsedMin / 5) * 5)));
  const [state, action, pending] = useActionState(stopTimer, undefined);
  const [discarding, startDiscard] = useTransition();
  useEffect(() => {
    if (state?.ok) {
      haptic("success");
      onClose();
    }
  }, [state, onClose]);
  const nudge = (d: number) => {
    haptic();
    setMinutes((m) => Math.min(960, Math.max(5, m + d)));
  };
  return (
    <Modal open onClose={onClose} title="Stop & log">
      <form action={action} className="space-y-4">
        <p className="text-sm text-muted">{title}</p>
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="btn btn-ghost h-12 w-12 justify-center px-0" onClick={() => nudge(-5)} aria-label="5 minutes less"><Minus size={18} /></button>
          <div className="text-center">
            <p className="font-mono text-4xl font-bold tabular-nums text-lime">{fmtMin(minutes)}</p>
            <p className="text-xs text-muted">timer says {fmtMin(elapsedMin)}{elapsedMin > 600 ? " — still right?" : ""}</p>
          </div>
          <button type="button" className="btn btn-ghost h-12 w-12 justify-center px-0" onClick={() => nudge(5)} aria-label="5 minutes more"><Plus size={18} /></button>
        </div>
        <input type="hidden" name="minutes" value={minutes} />
        <div>
          <label className="label" htmlFor="timer-note">What did you do? (optional)</label>
          <input id="timer-note" name="note" className="input" maxLength={300} defaultValue={timer.questTitle ? "" : (timer.note ?? "")} placeholder={timer.questTitle ?? "Swept the studio, fixed the gate…"} />
        </div>
        <FormMessage state={state} />
        <SubmitButton pending={pending} className="btn btn-primary min-h-12 w-full" pendingText="Logging…">Log {fmtMin(minutes)} ✔</SubmitButton>
        <button
          type="button"
          className="btn btn-ghost btn-sm w-full text-red"
          disabled={discarding}
          onClick={() => confirm("Throw away this timer without logging?") && startDiscard(async () => { await discardTimer(); onClose(); })}
        >
          Discard timer
        </button>
      </form>
    </Modal>
  );
}

/** Start a timer (optionally on a quest). If one's running, opens it instead. */
export function StartTimerButton({ questId, running, className, label = "Start timer" }: { questId?: string; running?: boolean; className?: string; label?: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  if (running)
    return (
      <button type="button" className={className ?? "btn btn-ghost"} onClick={openTimerSheet}>
        <Timer size={16} /> Timer running
      </button>
    );
  return (
    <span className="contents">
      <button
        type="button"
        className={className ?? "btn btn-ghost"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            haptic("medium");
            const r = await startTimer(questId ?? null);
            setErr(r?.error ?? null);
          })
        }
      >
        <Play size={16} /> {pending ? "Starting…" : label}
      </button>
      {err && <span role="alert" className="text-xs text-red">{err}</span>}
    </span>
  );
}
