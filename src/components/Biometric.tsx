"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, ScanFace, Smartphone, Trash2 } from "lucide-react";
import { enrollDevice, forgetDevice, unlockWithDevice } from "@/app/actions";
import { biometricName, forgetUnlock, hasSavedUnlock, readUnlock, saveUnlock } from "@/lib/biometric";
import { platform } from "@/lib/native";
import { timeAgo } from "@/lib/game";

const Icon = ({ name, size = 22 }: { name: string; size?: number }) => (/face/i.test(name) ? <ScanFace size={size} /> : <Fingerprint size={size} />);

/** Login screen, in the app: one tap (or none) to sign in with Face ID / fingerprint. */
export function BiometricLogin({ houseName, next }: { houseName: string; next?: string | null }) {
  const [name, setName] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();

  const unlock = () =>
    start(async () => {
      setMsg(null);
      const c = await readUnlock(houseName);
      if (c === "gone") {
        setName(null);
        return setMsg("Your phone's Face ID or fingerprints changed, so use your PIN once to turn it back on.");
      }
      if (!c) return;
      const r = await unlockWithDevice(c.handle, c.token);
      if (r.error) {
        await forgetUnlock();
        setName(null);
        return setMsg(r.error);
      }
      router.replace(next ?? "/");
    });

  useEffect(() => {
    let alive = true;
    (async () => {
      const n = await biometricName();
      if (!n || !(await hasSavedUnlock()) || !alive) return;
      setName(n);
      // Ask straight away once per app launch; after that, the button.
      if (!sessionStorage.getItem("ah-bio-auto")) {
        sessionStorage.setItem("ah-bio-auto", "1");
        unlock();
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!name && !msg) return null;
  return (
    <div className="mx-auto mb-6 w-full max-w-sm text-center">
      {name && (
        <button onClick={unlock} disabled={busy} className="btn btn-primary h-14 w-full text-base">
          <Icon name={name} /> {busy ? "Unlocking…" : `Unlock with ${name}`}
        </button>
      )}
      {msg && <p role="status" className="mt-3 text-sm text-amber">{msg}</p>}
      {name && <p className="mt-3 text-xs text-muted">or pick yourself below and use your PIN</p>}
    </div>
  );
}

/** After a PIN sign-in in the app: offer Face ID / fingerprint once. */
export function BiometricOffer({ handle }: { handle: string }) {
  const [name, setName] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const key = `ah-bio-asked-${handle}`;

  useEffect(() => {
    const t = setTimeout(async () => {
      // Not over the welcome tour, and only once per person per phone.
      if (localStorage.getItem(key) || !localStorage.getItem(`ah-tour-done-${handle}`)) return;
      const n = await biometricName();
      if (n && !(await hasSavedUnlock())) setName(n);
    }, 1200);
    return () => clearTimeout(t);
  }, [handle, key]);

  if (!name) return null;
  const done = () => {
    localStorage.setItem(key, "1");
    setName(null);
  };
  const yes = () =>
    start(async () => {
      const r = await enrollDevice(platform() === "ios" ? "iPhone" : platform() === "android" ? "Android phone" : "Phone");
      if (!("token" in r) || !r.token) return setErr(r.error ?? "Couldn't set it up.");
      try {
        await saveUnlock(r.handle, r.token);
        localStorage.setItem("ah-bio-id", r.id);
        done();
      } catch {
        await forgetDevice(r.id);
        setErr(`${name} was cancelled. You can turn it on later from your profile.`);
      }
    });

  return (
    <div className="animate-fade vv-fit fixed inset-0 z-[55] flex items-end justify-center bg-black/60 backdrop-blur-sm md:items-center" role="dialog" aria-label={`Use ${name}`}>
      <div className="card animate-sheet sheet-max w-full max-w-md overflow-y-auto rounded-b-none bg-panel p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center md:rounded-b-[18px]">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-lime/15 text-lime"><Icon name={name} size={32} /></div>
        <h2 className="mt-4 text-lg font-bold">Use {name} next time?</h2>
        <p className="mt-2 text-sm text-muted">Skip the PIN on this phone. Your PIN still works, and you can turn this off on your profile.</p>
        {err && <p role="status" className="mt-2 text-sm text-amber">{err}</p>}
        <div className="mt-5 grid gap-2">
          <button className="btn btn-primary h-12" disabled={busy} onClick={yes}>Turn on {name}</button>
          <button className="btn btn-ghost" onClick={done}>Not now</button>
        </div>
      </div>
    </div>
  );
}

type Device = { id: string; label: string; created_at: string; last_used_at: string | null };

/** Profile: phones that can sign in as me with Face ID / fingerprint. */
export function BiometricDevices({ devices, handle }: { devices: Device[]; handle: string }) {
  const [here, setHere] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    // Read after mount: localStorage and the native bridge only exist in the browser.
    const id = localStorage.getItem("ah-bio-id");
    biometricName().then(async (n) => {
      setName(n);
      setHere(id && (await hasSavedUnlock()) ? id : null);
    });
  }, []);

  const enable = () =>
    start(async () => {
      setErr(null);
      const r = await enrollDevice(platform() === "ios" ? "iPhone" : "Android phone");
      if (!("token" in r) || !r.token) return setErr(r.error ?? "Couldn't set it up.");
      try {
        await saveUnlock(r.handle, r.token);
        localStorage.setItem("ah-bio-id", r.id);
        localStorage.setItem(`ah-bio-asked-${handle}`, "1");
        setHere(r.id);
      } catch {
        await forgetDevice(r.id);
        setErr("Cancelled.");
      }
    });

  const remove = (id: string) =>
    start(async () => {
      if (id === here) {
        await forgetUnlock();
        setHere(null);
      }
      await forgetDevice(id);
    });

  if (!name && !devices.length) return null;
  return (
    <section className="card p-5" aria-label="Face ID and fingerprint">
      <h2 className="pixel text-sm">🔐 Sign-in on your phones</h2>
      <p className="mt-1 text-sm text-muted">Phones that can sign in as you with Face ID or a fingerprint. Remove one you lost, and it stops working right away.</p>
      <ul className="mt-3 divide-y divide-line">
        {devices.map((d) => (
          <li key={d.id} className="flex items-center gap-3 py-2.5">
            <Smartphone size={20} className="shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{d.label}{d.id === here && <span className="text-lime"> · this phone</span>}</p>
              <p className="text-xs text-muted" suppressHydrationWarning>Added {timeAgo(d.created_at)}{d.last_used_at ? ` · last used ${timeAgo(d.last_used_at)}` : ""}</p>
            </div>
            <button className="btn btn-sm h-10 w-10 justify-center px-0 text-red" disabled={busy} onClick={() => remove(d.id)} aria-label={`Remove ${d.label}`}><Trash2 size={16} /></button>
          </li>
        ))}
        {!devices.length && <li className="py-2 text-sm text-muted">None yet.</li>}
      </ul>
      {name && !here && (
        <button className="btn btn-primary mt-3" disabled={busy} onClick={enable}><Icon name={name} size={18} /> Use {name} on this phone</button>
      )}
      {err && <p role="status" className="mt-2 text-sm text-amber">{err}</p>}
    </section>
  );
}
