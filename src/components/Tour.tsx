"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";

export function openTour() {
  window.dispatchEvent(new Event("open-tour"));
}

export const tourKey = (handle: string) => `ah-tour-done-${handle}`;

const SLIDES = [
  {
    emoji: "🏠",
    title: "Welcome home",
    body: "This app keeps the house running: chores and fixes are quests, the people are the crew, and your hours are counted fairly.",
  },
  {
    emoji: "⚔️",
    title: "Quests",
    body: "Grab a quest, do it, mark it done. On the board, swipe a card right to claim or finish it, and left for more. Add before and after photos as proof.",
  },
  {
    emoji: "⏱️",
    title: "Hours",
    body: "Log your work-exchange hours from the dock. Hours on house upgrades the owner bought count as free work: they earn XP but not toward your commitment.",
  },
  {
    emoji: "🎁",
    title: "Perks",
    body: "The owner offers new amenities and anyone can suggest one. Everybody votes. Most votes rise to the top, and the list is in plain order: no algorithm.",
  },
  {
    emoji: "🎖️",
    title: "Roles",
    body: "Leaders, property, exchange and page managers each look after their part. Projects have a lead, maintainers and crew, and can split into sub-projects.",
  },
  {
    emoji: "✨",
    title: "The Oracle",
    body: "Tap ✨ and just type: “add fix the sink to the kitchen project” or “log 2h painting”. It works offline with simple commands too.",
  },
];

/** A short swipeable tour, shown once per person on this device and reopenable from the menu. */
export function Tour({ handle, houseName, welcome, hold }: { handle: string; houseName?: string | null; welcome?: string | null; hold?: boolean }) {
  const key = tourKey(handle);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Let the first screen paint before the tour slides up.
    const first = setTimeout(() => {
      try {
        // The host is still setting up the house: one guide at a time.
        if (!hold && !localStorage.getItem(key)) setOpen(true);
      } catch {}
    }, 350);
    const show = () => {
      setI(0);
      setOpen(true);
    };
    window.addEventListener("open-tour", show);
    return () => {
      clearTimeout(first);
      window.removeEventListener("open-tour", show);
    };
  }, [key, hold]);

  const close = useCallback(() => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setOpen(false);
  }, [key]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    track.current?.scrollTo({ left: 0 });
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  if (!open) return null;
  const go = (n: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };
  const last = i === SLIDES.length - 1;

  return (
    <div className="animate-fade vv-fit fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-center md:p-4">
      <div role="dialog" aria-modal="true" aria-label="Welcome tour" className="card animate-sheet sheet-max relative w-full max-w-md overflow-y-auto rounded-b-none bg-panel pb-[max(1rem,env(safe-area-inset-bottom))] md:rounded-b-[18px]">
        <button onClick={close} className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-xl text-muted active:bg-text/5" aria-label="Skip tour">
          <X size={18} />
        </button>
        <div
          ref={track}
          onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        >
          {SLIDES.map((s, n) => (
            <section key={s.title} className="w-full shrink-0 snap-center px-6 pb-4 pt-10 text-center" aria-hidden={n !== i}>
              <div className="mx-auto grid h-24 w-24 place-items-center rounded-3xl border border-line bg-text/5 text-5xl">{s.emoji}</div>
              <h2 className="pixel mt-5 text-base text-lime">{n === 0 && houseName ? houseName : s.title}</h2>
              <p className="mx-auto mt-3 max-w-xs text-[15px] leading-relaxed text-text/90">{s.body}</p>
              {n === 0 && welcome && <p className="mx-auto mt-3 max-w-xs whitespace-pre-line rounded-xl border border-amber/30 bg-amber/10 p-3 text-left text-sm">{welcome}</p>}
            </section>
          ))}
        </div>
        <div className="flex items-center gap-3 px-5 pt-2">
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {SLIDES.map((s, n) => (
              <span key={s.title} className={`h-2 rounded-full transition-all ${n === i ? "w-6 bg-lime" : "w-2 bg-text/20"}`} />
            ))}
          </div>
          <span className="sr-only" aria-live="polite">Step {i + 1} of {SLIDES.length}</span>
          {last ? (
            <button onClick={close} className="btn btn-primary h-12 px-6">Let&apos;s go</button>
          ) : (
            <button onClick={() => go(i + 1)} className="btn btn-primary h-12 px-5">Next <ChevronRight size={16} /></button>
          )}
        </div>
      </div>
    </div>
  );
}
