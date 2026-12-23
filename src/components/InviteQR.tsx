"use client";
import { useState, useTransition } from "react";
import { QrCode, Share2, Copy, Lock } from "lucide-react";
import { Modal } from "./NewQuest";
import { cancelInvites, makeInvite } from "@/app/invite-actions";
import { haptic } from "@/lib/native";
import { isNetworkError } from "@/lib/offlineQueue";

type Invite = { url: string; svg: string; expires: number };

/** One fresh invite at a time: make it, share it, copy it, cancel them all. */
export function useInvite(initialDays: 1 | 7 = 1) {
  const [days, setDays] = useState<1 | 7>(initialDays);
  const [inv, setInv] = useState<Invite | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const make = (d: 1 | 7 = days) =>
    start(async () => {
      setDays(d);
      setMsg(null);
      try {
        const r = await makeInvite(d);
        if (r.ok) setInv({ url: r.url, svg: r.svg, expires: r.expires });
        else setMsg(r.error);
      } catch (e) {
        if (!isNetworkError(e)) throw e;
        setMsg("Couldn't reach the house. Try again when you have signal.");
      }
    });
  const copy = async () => {
    if (!inv) return;
    try {
      await navigator.clipboard.writeText(inv.url);
      setMsg("Link copied.");
    } catch {
      setMsg(inv.url); // no clipboard here: show the link so they can copy it by hand
    }
  };
  const share = async () => {
    if (!inv) return;
    haptic();
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Join our house", text: "Here's your invite to the house app:", url: inv.url });
    } catch {}
  };
  const cancelAll = () =>
    start(async () => {
      const r = await cancelInvites();
      setInv(null);
      setMsg("ok" in r && r.ok ? r.ok : (r.error ?? null));
    });
  return { days, inv, msg, pending, make, copy, share, cancelAll };
}

export function InviteCode({ inv, pending }: { inv: Invite | null; pending: boolean }) {
  return (
    <div className="mx-auto aspect-square w-full max-w-[17rem] overflow-hidden rounded-2xl bg-white p-3" aria-live="polite">
      {inv && !pending ? (
        <div role="img" aria-label="Invite QR code" className="[&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: inv.svg }} />
      ) : (
        <div className="grid h-full place-items-center text-sm text-[#5b534a]">{pending ? "Making a fresh code…" : "—"}</div>
      )}
    </div>
  );
}

/** Show a QR the new person scans with their camera: it opens the join page with the invite already filled in. */
export function InviteQR({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { days, inv, msg, pending, make, copy, share, cancelAll } = useInvite();

  return (
    <>
      <button
        className={className ?? "btn btn-primary btn-sm"}
        onClick={() => {
          setOpen(true);
          make(days);
        }}
      >
        <QrCode size={16} /> Invite
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Invite someone">
        <div className="space-y-4">
          <p className="text-sm text-muted">They scan this with their phone camera, set up their character and pick a PIN. You get a ping and approve them.</p>
          <InviteCode inv={inv} pending={pending} />
          <div role="radiogroup" aria-label="Valid for" className="grid grid-cols-2 gap-2">
            {([1, 7] as const).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={days === d}
                className={`btn btn-sm ${days === d ? "btn-primary" : "btn-ghost"}`}
                onClick={() => make(d)}
                disabled={pending}
              >
                Valid {d === 1 ? "24 hours" : "7 days"}
              </button>
            ))}
          </div>
          {inv && <p className="text-center text-xs text-muted">Works until {new Date(inv.expires).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-ghost" onClick={share} disabled={!inv}><Share2 size={16} /> Send link</button>
            <button className="btn btn-ghost" onClick={copy} disabled={!inv}><Copy size={16} /> Copy</button>
          </div>
          <button className="btn btn-ghost btn-sm w-full text-red" onClick={cancelAll}>
            <Lock size={14} /> Cancel all invite links
          </button>
          {msg && <p role="status" className="text-center text-sm text-lime">{msg}</p>}
        </div>
      </Modal>
    </>
  );
}
