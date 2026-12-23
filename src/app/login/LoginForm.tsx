"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { useState } from "react";
import { login, loginApplicant } from "@/app/actions";
import { avatarUrl } from "@/components/Avatar";
import { FormMessage, SubmitButton } from "@/components/SubmitButton";

type Mini = { handle: string; name: string; avatar_style: string; avatar_seed: string; avatar_bg: string };

/** For people still waiting on a host. They're never listed here, so they type their name. */
export function ApplicantLogin() {
  const { state, onSubmit, pending } = useKeepForm(loginApplicant);
  return (
    <details className="card mx-auto mt-6 w-full max-w-sm p-4">
      <summary className="cursor-pointer text-center text-sm font-semibold">Already applied? Check your application</summary>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <div>
          <label className="label" htmlFor="ap-who">Name you applied with</label>
          <input id="ap-who" name="who" className="input" autoComplete="name" maxLength={60} required />
        </div>
        <div>
          <label className="label" htmlFor="ap-pin">PIN</label>
          <input id="ap-pin" name="pin" className="input" type="password" inputMode="numeric" pattern="\d{4,8}" autoComplete="off" required />
        </div>
        <FormMessage state={state} />
        <SubmitButton pending={pending} className="btn btn-primary w-full" pendingText="Checking…">Open my application</SubmitButton>
      </form>
    </details>
  );
}

export function LoginForm({ residents, next }: { residents: Mini[]; next?: string | null }) {
  const [picked, setPicked] = useState<Mini | null>(null);
  const { state, onSubmit, pending } = useKeepForm(login);

  if (!picked)
    return (
      <div className="tilt grid grid-cols-3 gap-3 sm:grid-cols-4">
        {residents.map((r) => (
          <button key={r.handle} onClick={() => setPicked(r)} className="polaroid card-hover flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatarUrl(r)} alt="" className="photo aspect-square w-full !rounded-[2px]" />
            <span className="marker max-w-full truncate text-base">{r.name}</span>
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
      <img src={avatarUrl(picked)} alt="" className="mx-auto photo h-28 w-28 -rotate-2" />
      <p className="marker text-2xl">Hey {picked.name} 👋</p>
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
