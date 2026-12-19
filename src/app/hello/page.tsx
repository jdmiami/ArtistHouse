export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/data";
import { getApplicant, getMe } from "@/lib/session";

export const metadata = { title: "Welcome" };

/** The front door: a zine cover, and two ways in. */
export default async function Hello() {
  if (await getMe()) redirect("/");
  const [s, a] = await Promise.all([getSettings(), getApplicant()]);
  if (a && a.status !== "member") redirect("/welcome");
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between border-b-[1.5px] border-text pb-2">
        <p className="pixel text-[10px] text-muted">Issue Nº 1</p>
        <p className="pixel text-[10px] text-muted">Made by the residents</p>
      </header>

      <section className="relative flex flex-1 flex-col justify-center py-10">
        <p className="stamp self-start text-pink">Make Artist House Great Again</p>
        <h1 className="riso mt-6 text-[3.3rem] leading-[.95] sm:text-6xl">
          Welcome to <span className="text-lime">The Artist House</span>
        </h1>

        <div className="cutout tape mt-9 px-5 pb-4 pt-6">
          <p className="text-[1.05rem] leading-relaxed">
            A home for working artists. Make your art, care for the house, look out for each other.
          </p>
        </div>

        <div aria-hidden className="sticker absolute -right-1 top-4 h-[4.5rem] w-[4.5rem] !rotate-[8deg] text-4xl">🏠</div>
      </section>

      <div className="space-y-3">
        <Link href={s ? "/join" : "/setup"} className="btn btn-primary w-full py-3.5 text-base">Sign up</Link>
        <Link href="/login" className="btn w-full py-3.5 text-base">Log in</Link>
      </div>
      <p className="pixel mt-8 flex justify-center gap-5 text-[10px] text-muted">
        <Link href="/support" className="tap-link">Support</Link>
        <Link href="/privacy" className="tap-link">Privacy</Link>
      </p>
    </main>
  );
}
