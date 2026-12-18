"use client";
import { useSyncExternalStore } from "react";

type Clock = { subscribe: (cb: () => void) => () => void; get: () => number };
const clocks = new Map<number, Clock>();

function clock(every: number): Clock {
  let c = clocks.get(every);
  if (c) return c;
  let now = Date.now();
  let timer: ReturnType<typeof setInterval> | null = null;
  const subs = new Set<() => void>();
  const tick = () => {
    now = Date.now();
    subs.forEach((f) => f());
  };
  c = {
    subscribe(cb) {
      subs.add(cb);
      if (!timer) {
        timer = setInterval(tick, every);
        queueMicrotask(tick);
      }
      return () => {
        subs.delete(cb);
        if (!subs.size && timer) {
          clearInterval(timer);
          timer = null;
        }
      };
    },
    get: () => now,
  };
  clocks.set(every, c);
  return c;
}

/** The current time, ticking every `every` ms. null while server-rendering, so nothing local-time leaks into hydration. */
export function useNow(every = 15_000): number | null {
  const c = clock(every);
  return useSyncExternalStore(c.subscribe, c.get, () => null);
}
