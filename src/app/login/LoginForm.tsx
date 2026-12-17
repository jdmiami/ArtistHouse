"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { useState } from "react";
import { login } from "@/app/actions";
import { avatarUrl } from "@/components/Avatar";
import { FormMessage, SubmitButton } from "@/components/SubmitButton";

type Mini = { handle: string; name: string; avatar_style: string; avatar_seed: string; avatar_bg: string };

export function LoginForm({ residents, next }: { residents: Mini[]; next?: string | null }) {
  const [picked, setPicked] = useState<Mini | null>(null);
  const { state, onSubmit, pending } = useKeepForm(login);

  if (!picked)
    return (
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {residents.map((r) => (
          <button key={r.handle} onClick={() => setPicked(r)} className="card card-hover flex flex-col items-center gap-2 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatarUrl(r)} alt="" className="aspect-square w-full rounded-[28%]" />
            <span className="text-sm font-semibold">{r.name}</span>
          </button>
        ))}
        {residents.length === 0 && <p className="col-span-full text-center text-muted">No residents yet.</p>}
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="card mx-auto w-full max-w-sm space-y-4 p-6 text-center animate-pop">
      <input type="hidden" name="handle" value={picked.handle} />
      {next && <input type="hidden" name="next" value={next} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={avatarUrl(picked)} alt="" className="mx-auto h-28 w-28 rounded-[28%] shadow-[0_0_40px_-8px_var(--lime)]" />
      <p className="text-xl font-bold">Hey {picked.name} 👋</p>
      <input
        name="pin"
        autoFocus
        className="input text-center text-2xl tracking-[0.5em]"
        inputMode="numeric"
        pattern="\d{4,8}"
        type="password"
        placeholder="••••"
        required
        aria-label="PIN"
      />
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary w-full" pendingText="Unlocking…">Enter the house</SubmitButton>
      <button type="button" onClick={() => setPicked(null)} className="btn btn-ghost btn-sm w-full">Not you?</button>
    </form>
  );
}
