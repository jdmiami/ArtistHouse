"use client";
import { useEffect, useRef } from "react";
import { plugin } from "@/lib/native";

type Bridge = { update: (o: { json: string }) => Promise<unknown>; clear: () => Promise<unknown> };

/** Clears the home screen widget on sign-out, so it never shows the last person's numbers. */
export function clearWidget() {
  plugin<Bridge>("WidgetBridge")?.clear?.().catch(() => {});
}

/**
 * Keeps the iPhone / Android home screen widget fresh: pushes a small snapshot (your hours this week,
 * next quest, the Entropy Beast) when the app opens, when the house changes, and when you leave the app.
 * Between visits the widget refreshes itself with a read-only token. Does nothing in a browser.
 */
export function WidgetSync({ sig }: { sig: string }) {
  const last = useRef(0);
  useEffect(() => {
    const bridge = plugin<Bridge>("WidgetBridge");
    if (!bridge?.update) return;
    const push = async (force = false) => {
      if (!force && Date.now() - last.current < 15_000) return;
      last.current = Date.now();
      try {
        const r = await fetch("/api/widget", { cache: "no-store" });
        if (r.ok) await bridge.update({ json: await r.text() });
      } catch {}
    };
    void push(true);
    const onHide = () => document.visibilityState === "hidden" && void push(true);
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [sig]);
  return null;
}
