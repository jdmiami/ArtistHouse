"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addQuestPhoto } from "@/app/actions";
import { haptic } from "@/lib/native";
import { shrink } from "./QuestPhotos";

type Q = { id: string; title: string; mine: boolean; done: boolean; photos: number };

/** Receives a photo shared from another app (kept on the phone by the service worker) and attaches it to a quest. */
export function ShareToQuest({ quests }: { quests: Q[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [quest, setQuest] = useState(quests.find((q) => q.mine && !q.done)?.id ?? "");
  const [kind, setKind] = useState<"before" | "after">("after");
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    let u: string | null = null;
    (async () => {
      try {
        const res = await (await caches.open("ah-share")).match("/share/photo");
        if (res) {
          const blob = await res.blob();
          const f = new File([blob], "shared.jpg", { type: blob.type || "image/jpeg" });
          u = URL.createObjectURL(f);
          setFile(f);
          setUrl(u);
        }
      } catch {}
      setLoaded(true);
    })();
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, []);

  const clear = async () => {
    try {
      await (await caches.open("ah-share")).delete("/share/photo");
    } catch {}
  };

  const send = () =>
    start(async () => {
      setErr(null);
      if (!file || !quest) return;
      let small: File, w: number, h: number;
      try {
        ({ file: small, w, h } = await shrink(file));
      } catch {
        return setErr("Couldn't read that photo — try another.");
      }
      const f = new FormData();
      f.set("quest_id", quest); f.set("kind", kind); f.set("photo", small); f.set("width", String(w)); f.set("height", String(h));
      try {
        const r = await addQuestPhoto(f);
        if (r?.error) return setErr(r.error);
      } catch (e) {
        console.error(e);
        return setErr("Couldn't upload — check your connection and try again.");
      }
      haptic("success");
      await clear();
      router.replace(`/quests/${quest}`);
    });

  if (!loaded) return <p className="card p-5 text-sm text-muted">Opening the photo…</p>;
  if (!file) return <p className="card p-5 text-sm text-muted">Nothing was shared. From your photos, tap Share and pick Artist House to add a picture to a quest.</p>;

  return (
    <div className="card space-y-4 p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="The shared photo" className="max-h-72 w-full rounded-xl object-contain" />}
      <div>
        <label className="label" htmlFor="share-quest">Quest</label>
        <select id="share-quest" className="input" value={quest} onChange={(e) => setQuest(e.target.value)}>
          <option value="">Pick a quest…</option>
          {quests.map((q) => (
            <option key={q.id} value={q.id} disabled={q.photos >= 6}>
              {q.mine ? "⭐ " : ""}{q.title}{q.done ? " (done)" : ""}{q.photos >= 6 ? " — full" : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Before or after">
        {(["before", "after"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`btn min-h-12 ${kind === k ? "btn-primary" : ""}`}>
            {k === "before" ? "Before" : "After"}
          </button>
        ))}
      </div>
      {err && <p role="alert" className="text-sm text-red">{err}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary min-h-12 flex-1" disabled={!quest || busy} onClick={send}>{busy ? "Adding…" : "Add photo 📷"}</button>
        <button className="btn min-h-12" onClick={async () => { await clear(); router.replace("/"); }}>Cancel</button>
      </div>
    </div>
  );
}
