"use client";
import { useState, useTransition } from "react";
import { QrCode, Share2, Copy, Lock } from "lucide-react";
import { Modal } from "./NewQuest";
import { cancelInvites, makeInvite } from "@/app/invite-actions";
import { haptic } from "@/lib/native";

type Invite = { url: string; svg: string; expires: number };

/** Show a QR the new person scans with their camera: it opens the join page with the invite already filled in. */
export function InviteQR({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<1 | 7>(1);
  const [inv, setInv] = useState<Invite | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const make = (d: 1 | 7) =>
    start(async () => {
      setDays(d);
      setMsg(null);
      const r = await makeInvite(d);
      if (r.ok) setInv({ url: r.url, svg: r.svg, expires: r.expires });
      else setMsg(r.error);
    });

  const share = async () => {
    if (!inv) return;
    haptic();
    try {
      if (navigator.share) await navigator.share({ title: "Join our house", text: "Here's your invite to the house app:", url: inv.url });
      else {
        await navigator.clipboard.writeText(inv.url);
        setMsg("Link copied.");
      }
    } catch {}
  };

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
          <p className="text-sm text-muted">They scan this with their phone camera, pick a name, PIN and avatar, and they&apos;re in. No code to type.</p>
          <div className="mx-auto aspect-square w-full max-w-[17rem] overflow-hidden rounded-2xl bg-white p-3" aria-live="polite">
            {inv && !pending ? (
              <div role="img" aria-label="Invite QR code" className="[&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: inv.svg }} />
            ) : (
              <div className="grid h-full place-items-center text-sm text-ink/60">{pending ? "Making a fresh code…" : "—"}</div>
            )}
          </div>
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
            <button
              className="btn btn-ghost"
              onClick={async () => {
                if (!inv) return;
                await navigator.clipboard?.writeText(inv.url).catch(() => {});
                setMsg("Link copied.");
              }}
              disabled={!inv}
            >
              <Copy size={16} /> Copy
            </button>
          </div>
          <button
            className="btn btn-ghost btn-sm w-full text-red"
            onClick={() =>
              start(async () => {
                const r = await cancelInvites();
                setInv(null);
                setMsg("ok" in r && r.ok ? r.ok : (r.error ?? null));
              })
            }
          >
            <Lock size={14} /> Cancel all invite links
          </button>
          {msg && <p role="status" className="text-center text-sm text-lime">{msg}</p>}
        </div>
      </Modal>
    </>
  );
}
