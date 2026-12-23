"use client";
import { useId, useState } from "react";
import { Dices } from "lucide-react";
import { AVATAR_BGS, AVATAR_STYLES } from "@/lib/game";
import { printOf } from "@/lib/theme";
import { avatarUrl } from "./Avatar";

export function AvatarPicker({ initial }: { initial?: { style: string; seed: string; bg: string } }) {
  const [style, setStyle] = useState(initial?.style ?? "adventurer");
  const ssrSafeSeed = useId(); // deterministic on server + client → no hydration mismatch
  const [seed, setSeed] = useState(initial?.seed ?? ssrSafeSeed);
  const [bg, setBg] = useState(initial?.bg ?? "c6ff3d");
  const reroll = () => setSeed(Math.random().toString(36).slice(2, 10));
  const r = { avatar_style: style, avatar_seed: seed, avatar_bg: bg };
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <input type="hidden" name="avatar_style" value={style} />
      <input type="hidden" name="avatar_seed" value={seed} />
      <input type="hidden" name="avatar_bg" value={bg} />
      <div className="flex flex-col items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={avatarUrl(r)} src={avatarUrl(r)} alt="Your avatar" className="photo h-32 w-32 -rotate-2 animate-pop" />
        <button type="button" onClick={reroll} className="btn btn-sm">
          <Dices size={14} /> Reroll
        </button>
      </div>
      <div className="flex-1 space-y-3">
        <div>
          <span className="label">Style</span>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-7">
            {AVATAR_STYLES.map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => setStyle(s)}
                title={s}
                className={`rounded-xl p-0.5 transition ${style === s ? "ring-2 ring-lime" : "opacity-70 hover:opacity-100"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatarUrl({ avatar_style: s, avatar_seed: seed, avatar_bg: bg })} alt={s} className="photo aspect-square w-full" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Background</span>
          <div className="flex flex-wrap gap-2">
            {AVATAR_BGS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setBg(c)}
                aria-label={`Background #${c}`}
                className={`h-9 w-9 rounded-full border-[1.5px] border-text/70 ${bg === c ? "ring-2 ring-text ring-offset-2 ring-offset-[var(--ink)]" : ""}`}
                style={{ background: printOf(c) }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
