"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { plugin } from "@/lib/native";
import { openOracle } from "./Nav";
import { openSnap } from "./SnapQuest";
import { openTimerSheet } from "./WorkTimer";

type Listener = { remove: () => void };
type AppPlugin = {
  addListener: (ev: string, cb: (x: { url?: string }) => void) => Promise<Listener>;
  getLaunchUrl?: () => Promise<{ url?: string } | undefined>;
};
type PushPlugin = { addListener: (ev: string, cb: (x: { notification?: { data?: { url?: string } } }) => void) => Promise<Listener> };
type ZoomPlugin = { getPreferred: () => Promise<{ value: number }>; set: (o: { value: number }) => Promise<void> };

/** Same-site paths only: a link from outside must never send the app somewhere else. */
const safePath = (p?: string) => (p && p.startsWith("/") && !p.startsWith("//") ? p : null);

/** Home-screen quick actions and links: artisthouse://go/<action>. */
const GO: Record<string, string | (() => void)> = {
  log: "/exchange#log",
  quest: "/quests?new=1",
  oracle: () => openOracle(),
  snap: () => openSnap(),
  scan: "/scan",
  timer: () => openTimerSheet(),
  chat: "/chat",
  perks: "/perks",
  hours: "/exchange",
};

/** The glue between the iOS/Android shell and the web app. Renders nothing; does nothing in a browser. */
export function NativeBridge() {
  const router = useRouter();

  useEffect(() => {
    const app = plugin<AppPlugin>("App");
    const push = plugin<PushPlugin>("PushNotifications");
    const zoom = plugin<ZoomPlugin>("TextZoom");
    if (!app && !push && !zoom) return;

    const go = (raw?: string) => {
      if (!raw) return;
      try {
        const u = new URL(raw);
        // Room tags and QR codes are plain https links; with the app installed they open here (App Links / Universal Links).
        if (u.protocol === "https:" && u.host === window.location.host) {
          const p = safePath(u.pathname + u.search + u.hash);
          if (p) router.push(p);
          return;
        }
        if (u.protocol !== "artisthouse:" || u.host !== "go") return;
        const target = GO[u.pathname.replace(/^\//, "")];
        if (typeof target === "function") setTimeout(target, 300);
        else if (target) router.push(target);
      } catch {}
    };

    const subs: Promise<Listener>[] = [];
    if (app) {
      subs.push(app.addListener("appUrlOpen", (x) => go(x.url)));
      app.getLaunchUrl?.().then((x) => go(x?.url)).catch(() => {});
    }
    if (push) {
      subs.push(
        push.addListener("pushNotificationActionPerformed", (x) => {
          const p = safePath(x.notification?.data?.url);
          if (p) router.push(p);
        }),
      );
    }
    // Follow the phone's text size setting (iOS Dynamic Type / Android font scale).
    zoom?.getPreferred().then(({ value }) => zoom.set({ value: Math.min(2, Math.max(0.85, value)) })).catch(() => {});

    return () => {
      subs.forEach((s) => s.then((l) => l.remove()).catch(() => {}));
    };
  }, [router]);

  return null;
}
