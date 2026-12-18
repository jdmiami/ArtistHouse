export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/data";
import { getApplicant, getMe } from "@/lib/session";

export const metadata = { title: "Welcome" };

/** The front door: a welcome, and two ways in. */
export default async function Hello() {
  if (await getMe()) redirect("/");
  const [s, a] = await Promise.all([getSettings(), getApplicant()]);
  if (a && a.status !== "member") redirect("/welcome");
  const name = s?.house_name || "Artist House";
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col justify-center overflow-hidden px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] text-center">
      <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-pink/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -right-24 bottom-24 h-64 w-64 rounded-full bg-lime/20 blur-3xl" aria-hidden />
      <div className="relative">
        <div className="mb-5 text-7xl animate-float" aria-hidden>🏠</div>
        <p className="pixel text-[11px] uppercase tracking-widest text-pink">Make Artist House Great Again</p>
        <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Welcome to {name.startsWith("The ") ? name : `the ${name}`}</h1>
        <p className="mt-4 text-lg text-muted">A home for working artists. Make your art, care for the house, look out for each other. 🖤</p>
      </div>
      <div className="relative mt-10 space-y-3">
        <Link href={s ? "/join" : "/setup"} className="btn btn-primary w-full py-3.5 text-base">Sign up</Link>
        <Link href="/login" className="btn w-full py-3.5 text-base">Log in</Link>
      </div>
      <p className="relative mt-10 flex justify-center gap-4 text-xs text-muted">
        <Link href="/support" className="tap-link">Support</Link>
        <Link href="/privacy" className="tap-link">Privacy</Link>
      </p>
    </main>
  );
}
