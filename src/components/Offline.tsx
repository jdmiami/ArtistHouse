"use client";
import { stopPushHere } from "./PushSettings";
import { clearWidget } from "./WidgetSync";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { logHours } from "@/app/actions";
import { QUEUE_EVENT, readQueue, toFormData, writeQueue } from "@/lib/offlineQueue";

// Set for a few seconds after a sync, so a page that was already loading while the hours went in knows it's out of date.
const JUST_SYNCED = "ah-just-synced";
const WARM = ["/", "/quests", "/projects", "/exchange", "/residents", "/how"];

function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

function useQueued(handle: string) {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(QUEUE_EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(QUEUE_EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => readQueue().filter((e) => e.handle === handle).length,
    () => 0,
  );
}

/** Registers the service worker, saves the main pages for offline use, shows an offline bar, and syncs queued hours. */
export function Offline({ handle, profile }: { handle: string; profile: string }) {
  const online = useOnline();
  const queued = useQueued(handle);
  const router = useRouter();
  const [synced, setSynced] = useState(0);
  const syncing = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Once per tab session: refresh the offline copies of the main pages.
        if (sessionStorage.getItem("ah-warm")) return;
        sessionStorage.setItem("ah-warm", "1");
        reg.active?.postMessage({ type: "warm", urls: [...WARM, profile] });
      })
      .catch(() => {});
  }, [profile]);

  useEffect(() => {
    if (!online || !queued || syncing.current) return;
    syncing.current = true;
    (async () => {
      let sent = 0;
      // Each entry carries a client id the server de-duplicates on, so a retry after a half-finished send
      // (request reached the server, response lost) is safe. It leaves the queue only once the server answers.
      for (const e of readQueue().filter((x) => x.handle === handle)) {
        try {
          const r = await logHours(undefined, toFormData(e));
          writeQueue(readQueue().filter((x) => x.at !== e.at || x.handle !== e.handle));
          if (r?.ok) sessionStorage.setItem(JUST_SYNCED, String(++sent)); // an invalid entry (r.error) is dropped: retrying won't fix it
        } catch {
          break; // still unreachable; try again on the next "online"
        }
      }
      syncing.current = false;
      if (sent) {
        setSynced(sent);
        setTimeout(() => {
          setSynced(0);
          sessionStorage.removeItem(JUST_SYNCED);
        }, 4000);
        router.refresh();
      }
    })();
  }, [online, queued, handle, router]);

  // You moved on mid-sync: this page may have been built just before the hours landed. Refresh it and say so.
  useEffect(() => {
    const n = Number(sessionStorage.getItem(JUST_SYNCED));
    if (!n) return;
    sessionStorage.removeItem(JUST_SYNCED);
    const show = setTimeout(() => {
      setSynced(n);
      router.refresh();
    }, 0);
    const hide = setTimeout(() => setSynced(0), 4000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [router]);

  if (online && !queued && !synced) return null;
  return (
    <div className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+.5rem)] z-[55] mx-auto max-w-md md:bottom-6 md:top-auto" role="status">
      <div
        className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold ${
          !online ? "border-amber/40 bg-tint-amber text-amber" : synced ? "border-lime/40 bg-tint-lime text-lime" : "border-cyan/40 bg-tint-cyan text-cyan"
        }`}
      >
        {!online ? <CloudOff size={16} /> : <RefreshCw size={16} className={synced ? "" : "animate-spin"} />}
        <span className="flex-1">
          {!online
            ? `Offline — showing saved pages${queued ? ` · ${queued} hour log${queued > 1 ? "s" : ""} waiting` : ""}`
            : synced
              ? `Back online — synced ${synced} hour log${synced > 1 ? "s" : ""} ✔`
              : `Syncing ${queued} hour log${queued > 1 ? "s" : ""}…`}
        </span>
      </div>
    </div>
  );
}

/** Sign out, and wipe this device's offline copies of house pages first. */
export function clearOfflineData() {
  void stopPushHere();
  clearWidget();
  navigator.serviceWorker?.controller?.postMessage({ type: "clear" });
  sessionStorage.removeItem("ah-warm");
}
