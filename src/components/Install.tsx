"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X, Smartphone } from "lucide-react";
import { Modal } from "./NewQuest";

/**
 * Install the web app on the phone, no app store:
 * - Android (Chrome, Edge, Samsung): the browser's own one-tap install dialog.
 * - iPhone / iPad (Safari, and Chrome/Edge on iOS 16.4+): Share → Add to Home Screen, shown step by step.
 * Hidden once installed, inside the native shell, and for two weeks after "Not now".
 */
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window { __bip?: BIP | null }
}

const SNOOZE = "ah-install-snooze";
const OPEN = "ah-install";
export const openInstall = () => window.dispatchEvent(new Event(OPEN));

type Platform = "installed" | "android" | "ios" | "other";

function detect(): Platform {
  const html = document.documentElement;
  if (html.classList.contains("native") || html.classList.contains("pwa") || matchMedia("(display-mode: standalone)").matches) return "installed";
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return "ios";
  return window.__bip ? "android" : "other";
}

const store = {
  subscribe(cb: () => void) {
    window.addEventListener("ah-installable", cb);
    window.addEventListener("appinstalled", cb);
    const m = matchMedia("(display-mode: standalone)");
    m.addEventListener("change", cb);
    return () => {
      window.removeEventListener("ah-installable", cb);
      window.removeEventListener("appinstalled", cb);
      m.removeEventListener("change", cb);
    };
  },
  get: detect,
  server: (): Platform | null => null,
};
const usePlatform = () => useSyncExternalStore(store.subscribe, store.get, store.server);

const snoozed = () => {
  try {
    return Date.now() < Number(localStorage.getItem(SNOOZE) ?? 0);
  } catch {
    return false;
  }
};

async function promptInstall(): Promise<boolean> {
  const e = window.__bip;
  if (!e) {
    openInstall();
    return false;
  }
  await e.prompt();
  const { outcome } = await e.userChoice;
  window.__bip = null;
  window.dispatchEvent(new Event("ah-installable"));
  return outcome === "accepted";
}

/** Small invite on the hub. Android installs in one tap; iPhone opens the steps. */
export function InstallCard() {
  const platform = usePlatform();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const id = requestAnimationFrame(() => setHidden(snoozed()));
    return () => cancelAnimationFrame(id);
  }, []);
  const snooze = () => {
    try {
      localStorage.setItem(SNOOZE, String(Date.now() + 14 * 864e5));
    } catch {}
    setHidden(true);
  };
  if (hidden || (platform !== "android" && platform !== "ios")) return null;
  return (
    <section className="card animate-fade order-1 flex items-center gap-3 border-lime/30 bg-lime/[.06] p-3 sm:p-4 lg:order-none lg:col-span-3" aria-label="Install the app">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-lime/15 text-lime"><Smartphone size={22} /></div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Put the house on your home screen</p>
        <p className="text-xs text-muted">Full screen, works offline, gets notifications. No app store.</p>
      </div>
      <button className="btn btn-primary btn-sm shrink-0" onClick={async () => (platform === "android" ? (await promptInstall()) && setHidden(true) : openInstall())}>
        <Download size={15} /> Install
      </button>
      <button className="grid h-11 w-9 shrink-0 place-items-center rounded-lg text-muted active:bg-text/5" onClick={snooze} aria-label="Not now">
        <X size={16} />
      </button>
    </section>
  );
}

/** The step-by-step sheet, available on every screen (menu → Install the app). */
export function InstallSheet() {
  const platform = usePlatform();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);
  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Install the app">
      <InstallSteps platform={platform} onInstall={async () => (await promptInstall()) && setOpen(false)} />
    </Modal>
  );
}

function InstallSteps({ platform, onInstall }: { platform: Platform | null; onInstall: () => void }) {
  if (platform === "installed") return <p className="text-sm">You&apos;re already using the installed app. ✨</p>;
  if (platform === "android")
    return (
      <div className="space-y-3 text-sm">
        <p>One tap and it&apos;s on your home screen, full screen, with notifications.</p>
        <button className="btn btn-primary w-full" onClick={onInstall}><Download size={16} /> Install Artist House</button>
      </div>
    );
  if (platform === "ios")
    return (
      <ol className="space-y-3 text-sm">
        <Step n={1}>
          Tap <b className="inline-flex items-center gap-1">Share <Share size={15} className="text-cyan" /></b> — the square with an arrow, at the bottom of Safari (top right in Chrome).
        </Step>
        <Step n={2}>
          Scroll and tap <b className="inline-flex items-center gap-1">Add to Home Screen <SquarePlus size={15} className="text-cyan" /></b>.
        </Step>
        <Step n={3}>Tap <b>Add</b>, then open <b>Artist House</b> from your home screen. If it asks, sign in once more there; it remembers you after that.</Step>
        <li className="rounded-xl border border-line bg-well p-3 text-xs text-muted">
          Notifications on iPhone need iOS 16.4 or newer and only work from the home-screen app.
        </li>
      </ol>
    );
  return (
    <div className="space-y-2 text-sm">
      <p>Open this page on your phone, then:</p>
      <ul className="list-disc space-y-1 pl-5 text-muted">
        <li><b className="text-text">Android</b>: browser menu ⋮ → <b className="text-text">Install app</b> (or Add to Home screen).</li>
        <li><b className="text-text">iPhone / iPad</b>: Share → <b className="text-text">Add to Home Screen</b>.</li>
        <li><b className="text-text">Computer</b>: the install icon at the right of the address bar (Chrome, Edge).</li>
      </ul>
    </div>
  );
}

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex gap-3">
    <span className="pixel grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-lime text-xs text-ink">{n}</span>
    <span className="pt-0.5">{children}</span>
  </li>
);
