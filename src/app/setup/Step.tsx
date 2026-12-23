"use client";
import type { FormEvent, ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SETUP_STEPS } from "@/lib/setup";

/** One page of the walkthrough: where you are, what this step is for, the form, and the way on. */
export function Step({
  i, intro, children, error, pending, onSubmit, onBack, onSkip, onLater, next = "Save & continue", footer,
}: {
  i: number;
  intro: ReactNode;
  children: ReactNode;
  error?: string | null;
  pending?: boolean;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  onBack?: () => void;
  onSkip?: () => void;
  onLater?: () => void;
  next?: string;
  footer?: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 border-b-[1.5px] border-text pb-2">
        <p className="pixel text-[10px] text-pink">Setting up the house</p>
        {onLater ? <button type="button" onClick={onLater} className="tap-link pixel -my-4 text-[10px] text-muted">Finish later</button> : <p className="pixel text-[10px] text-muted">The Artist House</p>}
      </header>
      <div className="mt-3 flex gap-1" aria-hidden>
        {SETUP_STEPS.map((s, k) => <span key={s.id} className={`h-1.5 flex-1 rounded-full ${k <= i ? "bg-lime" : "bg-text/10"}`} />)}
      </div>
      <p className="pixel mt-5 text-[11px] text-muted">Step {i + 1} of {SETUP_STEPS.length}</p>
      <h1 id="step-title" tabIndex={-1} className="riso mt-1 text-[2.1rem] leading-tight outline-none">{SETUP_STEPS[i].title}</h1>
      <p className="mt-2 text-muted">{intro}</p>
      <div className="mt-6 flex-1 space-y-5">{children}</div>
      {/* Stays above the on-screen keyboard. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-line bg-[var(--ink)] px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3">
        {error && <p role="alert" className="mb-3 rounded-xl border border-red/40 bg-red/10 p-3 text-sm text-red">{error}</p>}
        {footer ?? (
          <div className="flex gap-2">
            {onBack && <button type="button" onClick={onBack} className="btn" aria-label="Back"><ArrowLeft size={18} /></button>}
            {onSkip && <button type="button" onClick={onSkip} className="btn btn-ghost" disabled={pending}>Skip</button>}
            <button type="submit" className="btn btn-primary flex-1" disabled={pending}>{pending ? "Saving…" : <>{next} <ArrowRight size={18} /></>}</button>
          </div>
        )}
      </div>
    </form>
  );
}
