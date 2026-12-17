"use client";
import { useEffect, useState } from "react";
import { burst } from "./Confetti";

type B = { id: string; name: string; emoji: string; desc: string };
type Moment = { kind: "level"; level: number; title: string } | { kind: "badges"; badges: B[] };

/**
 * Celebrates level-ups and new badges once, on this device. Compares the server's numbers with what this
 * phone last saw; the first visit just records them (no fake celebration for history).
 */
export function LevelUp({ handle, level, title, badges }: { handle: string; level: number; title: string; badges: B[] }) {
  const [queue, setQueue] = useState<Moment[]>([]);
  const m = queue[0] ?? null;
  const dismiss = () => {
    setQueue((q) => q.slice(1));
    if (queue.length > 1) setTimeout(() => burst(80), 150);
  };

  useEffect(() => {
    const key = `ah-progress-${handle}`;
    let seen: { level: number; badges: string[] } | null = null;
    try {
      seen = JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {}
    localStorage.setItem(key, JSON.stringify({ level, badges: badges.map((b) => b.id) }));
    if (!seen) return;
    const fresh = badges.filter((b) => !seen.badges.includes(b.id));
    const next: Moment[] = [];
    if (level > seen.level) next.push({ kind: "level", level, title });
    if (fresh.length) next.push({ kind: "badges", badges: fresh });
    if (!next.length) return;
    // No cleanup on purpose: a realtime refresh re-running this effect must not cancel the celebration.
    setTimeout(() => {
      setQueue((q) => [...q, ...next]);
      burst(110);
    }, 350);
  }, [handle, level, title, badges]);

  if (!m) return null;
  return (
    <div className="animate-fade fixed inset-0 z-[70] grid place-items-center bg-ink/90 p-6 backdrop-blur-md" onClick={dismiss} role="dialog" aria-label={m.kind === "level" ? "Level up" : "Badge unlocked"}>
      <div key={queue.length} className="levelup-pop text-center">
        {m.kind === "level" ? (
          <>
            <p className="pixel text-sm text-pink glow-pink">LEVEL UP!</p>
            <p className="levelup-num pixel mt-4 text-[96px] leading-none text-lime glow-lime">{m.level}</p>
            <p className="pixel mt-4 text-lg text-text">{m.title.toUpperCase()}</p>
            <p className="mx-auto mt-3 max-w-xs text-sm text-muted">The house is better because you showed up. Experience, not worth.</p>
          </>
        ) : (
          <>
            <p className="pixel text-sm text-pink glow-pink">{m.badges.length > 1 ? "BADGES UNLOCKED" : "BADGE UNLOCKED"}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-4">
              {m.badges.map((b) => (
                <div key={b.id} className="w-36">
                  <p className="levelup-num text-7xl">{b.emoji}</p>
                  <p className="mt-2 font-bold">{b.name}</p>
                  <p className="text-xs text-muted">{b.desc}</p>
                </div>
              ))}
            </div>
          </>
        )}
        <button
          className="btn btn-primary mt-8 px-8"
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }}
          autoFocus
        >
          {queue.length > 1 ? "Next ✦" : "Let's go ✦"}
        </button>
      </div>
    </div>
  );
}
