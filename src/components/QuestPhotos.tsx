"use client";
import { useRef, useState, useTransition } from "react";
import { Camera, Trash2, X } from "lucide-react";
import { createPortal } from "react-dom";
import { addQuestPhoto, deleteQuestPhoto } from "@/app/actions";
import { haptic } from "@/lib/native";
import type { QuestPhoto } from "@/lib/game";

/** Shrink on the phone: ≤1280px, JPEG. A 4 MB camera photo becomes ~200 KB. */
export async function shrink(file: File) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  for (const q of [0.75, 0.6, 0.45]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size < 1_000_000) return { file: new File([blob], "photo.jpg", { type: "image/jpeg" }), w, h };
  }
  throw new Error("too big");
}

export function QuestPhotos({ questId, photos, meId, canModerate, authorName }: {
  questId: string;
  photos: QuestPhoto[];
  meId: string;
  canModerate: boolean;
  authorName: Record<string, string>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<"before" | "after">(photos.some((p) => p.kind === "before") ? "after" : "before");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [busy, start] = useTransition();
  const [view, setView] = useState<QuestPhoto | null>(null);

  const pick = (k: "before" | "after") => { setKind(k); input.current?.click(); };
  const onFile = (file?: File) => {
    if (!file) return;
    setMsg(undefined);
    start(async () => {
      try {
        const { file: small, w, h } = await shrink(file);
        const f = new FormData();
        f.set("quest_id", questId); f.set("kind", kind); f.set("photo", small); f.set("width", String(w)); f.set("height", String(h));
        const res = await addQuestPhoto(f);
        setMsg(res ?? undefined);
        if (res?.ok) haptic("success");
      } catch {
        setMsg({ error: navigator.onLine ? "Couldn't read that photo — try another." : "You're offline — add the photo when you have signal." });
      }
      if (input.current) input.current.value = "";
    });
  };

  return (
    <section className="card p-5" aria-label="Photo proof">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="pixel text-sm">Photo proof{photos.length ? ` · ${photos.length}` : ""}</h2>
      </div>
      {photos.length > 0 && (
        <ul className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((p) => (
            <li key={p.id} className="relative">
              <button type="button" onClick={() => setView(p)} className="block w-full overflow-hidden rounded-xl border border-line" aria-label={`Open ${p.kind} photo`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-gated bytes */}
                <img src={`/api/photo/${p.id}`} alt={`${p.kind} photo`} loading="lazy" className="aspect-square w-full object-cover" />
              </button>
              <span className={`chip absolute left-2 top-2 bg-black/60 text-[10px] uppercase ${p.kind === "before" ? "text-amber" : "text-lime"}`}>{p.kind}</span>
              {(p.author_id === meId || canModerate) && (
                <button type="button" onClick={() => start(async () => { await deleteQuestPhoto(p.id); })} className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-muted active:text-red" aria-label="Remove photo">
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {photos.length < 6 && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => pick("before")} className="btn min-h-12 justify-center"><Camera size={16} /> Before</button>
          <button type="button" disabled={busy} onClick={() => pick("after")} className="btn btn-primary min-h-12 justify-center"><Camera size={16} /> After</button>
        </div>
      )}
      <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => onFile(e.target.files?.[0])} />
      {busy && <p className="mt-2 text-sm text-muted" role="status">Uploading…</p>}
      {!busy && msg && (msg.error || msg.ok) && <p role="status" className={`mt-2 text-sm ${msg.error ? "text-red" : "text-lime"}`}>{msg.error ?? msg.ok}</p>}
      {!photos.length && !busy && <p className="mt-2 text-xs text-muted">Snap a before and after — it helps whoever verifies, and it&apos;s satisfying.</p>}

      {view && createPortal(
        <div role="dialog" aria-label="Photo" className="vv-fit fixed inset-0 z-[60] grid place-items-center bg-black/90 p-3 pl-[max(.75rem,env(safe-area-inset-left))] pr-[max(.75rem,env(safe-area-inset-right))]" onClick={() => setView(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photo/${view.id}`} alt={`${view.kind} photo`} className="max-h-[85dvh] max-w-full rounded-xl object-contain" />
          <p className="mt-2 text-center text-xs text-muted">{view.kind} · {view.author_id ? authorName[view.author_id] ?? "" : ""}</p>
          <button type="button" className="safe-top absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white/10" aria-label="Close"><X size={20} /></button>
        </div>,
        document.body,
      )}
    </section>
  );
}
