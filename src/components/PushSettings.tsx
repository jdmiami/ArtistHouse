"use client";
import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { removePushSub, savePushSub, sendTestPush, setNotifyPrefs } from "@/app/actions";
import { isNativeApp, platform, plugin } from "@/lib/native";

type Topic = { id: string; label: string; emoji: string };
type NativePush = {
  requestPermissions: () => Promise<{ receive: string }>;
  register: () => Promise<void>;
  unregister?: () => Promise<void>;
  addListener: (ev: string, cb: (x: { value?: string; error?: string }) => void) => Promise<{ remove: () => void }>;
};

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

async function webSubscribe(vapid: string) {
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapid) }));
  const j = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
  return savePushSub({ kind: "web", endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth });
}

/** Re-save a rotated browser subscription (the service worker asks for this). Mounted once in the app layout. */
export function PushKeeper({ vapid }: { vapid: string }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !vapid) return;
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "push-resubscribe" && Notification.permission === "granted") webSubscribe(vapid).catch(() => {});
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, [vapid]);
  return null;
}

/** Stop alerts on this device (used on sign-out, so a shared phone stops getting someone else's notifications). */
export async function stopPushHere() {
  try {
    await plugin<NativePush>("PushNotifications")?.unregister?.();
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) {
      await removePushSub(sub.endpoint).catch(() => {});
      await sub.unsubscribe();
    }
  } catch {}
}

export function PushSettings({ topics, on, vapid, native }: { topics: readonly Topic[]; on: string[]; vapid: string; native: { ios: boolean; android: boolean } }) {
  const [mode, setMode] = useState<"loading" | "web" | "native" | "native-off" | "ios-install" | "unsupported">("loading");
  const [enabled, setEnabled] = useState(false);
  const [denied, setDenied] = useState(false);
  const [picked, setPicked] = useState(() => new Set(on));
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => {
    let alive = true;
    (async () => {
      let m: typeof mode = "unsupported";
      let en = false;
      if (isNativeApp()) {
        const ready = platform() === "ios" ? native.ios : platform() === "android" ? native.android : false;
        m = ready && plugin("PushNotifications") ? "native" : "native-off";
        en = m === "native" && localStorage.getItem("ah-native-push") === "1";
      } else if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
        m = "web";
        setDenied(Notification.permission === "denied");
        const reg = await navigator.serviceWorker.getRegistration();
        en = Notification.permission === "granted" && !!(await reg?.pushManager.getSubscription());
      } else if (/iPhone|iPad|iPod/.test(navigator.userAgent)) m = "ios-install";
      if (alive) {
        setMode(m);
        setEnabled(en);
      }
    })();
    return () => {
      alive = false;
    };
  }, [native.ios, native.android]);

  const turnOn = () =>
    start(async () => {
      setMsg(null);
      try {
        if (mode === "native") {
          const p = plugin<NativePush>("PushNotifications")!;
          const perm = await p.requestPermissions();
          if (perm.receive !== "granted") return setMsg("Notifications are off for this app in your phone's Settings.");
          const token = await new Promise<string>((res, rej) => {
            p.addListener("registration", (x) => res(x.value ?? ""));
            p.addListener("registrationError", (x) => rej(new Error(x.error)));
            p.register().catch(rej);
            setTimeout(() => rej(new Error("timeout")), 15000);
          });
          const r = await savePushSub({ kind: platform() === "ios" ? "apns" : "fcm", endpoint: token });
          if (r.error) return setMsg(r.error);
          localStorage.setItem("ah-native-push", "1");
          setEnabled(true);
          return;
        }
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setDenied(perm === "denied");
          return setMsg(perm === "denied" ? "Blocked. Allow notifications for this site in your browser settings, then try again." : "Not turned on.");
        }
        const r = await webSubscribe(vapid);
        if (r.error) return setMsg(r.error);
        setEnabled(true);
      } catch {
        setMsg("Couldn't turn on notifications on this device.");
      }
    });

  const turnOff = () =>
    start(async () => {
      await stopPushHere();
      localStorage.removeItem("ah-native-push");
      setEnabled(false);
    });

  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
    start(async () => {
      await setNotifyPrefs([...next]);
    });
  };

  return (
    <section className="card p-5" aria-label="Notifications" id="notifications">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="pixel text-sm">🔔 Notifications</h2>
        {enabled && <span className="chip border-lime/40 text-lime">On for this device</span>}
      </div>
      <p className="mt-1 text-sm text-muted">Only things that are about you. No streak nagging, no “you haven’t opened the app”.</p>

      {mode === "ios-install" && (
        <p className="mt-3 rounded-xl border border-cyan/30 bg-cyan/10 p-3 text-sm">
          On iPhone, first add this app to your Home Screen: tap <b>Share</b> → <b>Add to Home Screen</b>, then open it from there and come back here.
        </p>
      )}
      {mode === "native-off" && <p className="mt-3 rounded-xl border border-line p-3 text-sm text-muted">Phone alerts in the app need a one-time setup by whoever runs the house app. Everything else works.</p>}
      {mode === "unsupported" && <p className="mt-3 text-sm text-muted">This browser can&apos;t receive notifications.</p>}

      {(mode === "web" || mode === "native") && (
        <div className="mt-3 flex flex-wrap gap-2">
          {enabled ? (
            <>
              <button className="btn" disabled={busy} onClick={() => start(async () => { const r = await sendTestPush(); setMsg(r.ok ?? r.error ?? null); })}>
                <Send size={16} /> Send me a test
              </button>
              <button className="btn btn-ghost" disabled={busy} onClick={turnOff}><BellOff size={16} /> Turn off here</button>
            </>
          ) : (
            <button className="btn btn-primary" disabled={busy || denied} onClick={turnOn}><Bell size={16} /> Turn on for this device</button>
          )}
        </div>
      )}
      {denied && mode === "web" && <p className="mt-2 text-sm text-amber">Notifications are blocked for this site. Allow them in your browser&apos;s site settings.</p>}
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}

      <fieldset className="mt-4 border-t border-line pt-3">
        <legend className="label pt-3">Tell me when</legend>
        {topics.map((t) => (
          <label key={t.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
            <input type="checkbox" checked={picked.has(t.id)} onChange={() => toggle(t.id)} className="h-5 w-5 accent-[var(--lime)]" />
            <span>{t.emoji} {t.label}</span>
          </label>
        ))}
      </fieldset>
    </section>
  );
}
