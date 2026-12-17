"use client";
import { haptic } from "@/lib/native";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

const TRIGGER = 70;

/** Pull down at the top of any page to refetch it. Touch only; body has overscroll-behavior: none, so there's no native one to fight. */
export function PullToRefresh() {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [pending, start] = useTransition();
  const s = useRef<{ y: number; x: number; on: boolean; armed: boolean } | null>(null);

  useEffect(() => {
    const blocked = () => document.body.style.overflow === "hidden" || window.scrollY > 0;
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 1 || blocked()) return;
      s.current = { y: e.touches[0].clientY, x: e.touches[0].clientX, on: false, armed: false };
    };
    const move = (e: TouchEvent) => {
      const st = s.current;
      if (!st) return;
      const dy = e.touches[0].clientY - st.y;
      const dx = e.touches[0].clientX - st.x;
      if (!st.on) {
        if (dy > 10 && dy > Math.abs(dx) * 1.5 && window.scrollY <= 0) st.on = true;
        else if (Math.abs(dx) > 10 || dy < -10) return void (s.current = null);
        else return;
      }
      const v = Math.min(120, Math.max(0, dy * 0.5));
      if (v >= TRIGGER && !st.armed) haptic("medium");
      st.armed = v >= TRIGGER;
      setPull(v);
    };
    const up = () => {
      const st = s.current;
      s.current = null;
      if (st?.armed) start(() => router.refresh());
      setPull(0);
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, [router]);

  const shown = pending ? TRIGGER : pull;
  if (!shown) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center md:hidden"
      style={{ transform: `translateY(calc(env(safe-area-inset-top) + ${shown - 44}px))`, transition: pull ? "none" : "transform .2s" }}
    >
      <span
        className={`grid h-10 w-10 place-items-center rounded-full border border-line bg-panel shadow-lg ${shown >= TRIGGER ? "text-lime" : "text-muted"}`}
        style={{ opacity: Math.min(1, shown / 40) }}
      >
        <RefreshCw size={18} className={pending ? "animate-spin" : ""} style={pending ? undefined : { transform: `rotate(${shown * 3}deg)` }} />
        <span className="sr-only">{pending ? "Refreshing" : "Pull to refresh"}</span>
      </span>
    </div>
  );
}
