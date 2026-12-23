export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getResidents, getSettings } from "@/lib/data";
import { getMe } from "@/lib/session";
import { AuthShell } from "@/components/AuthShell";
import { ApplicantLogin, LoginForm } from "./LoginForm";
import { BiometricLogin } from "@/components/Biometric";
import { safeNext } from "@/lib/next";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ deleted?: string; next?: string }> }) {
  const { deleted, next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  const s = await getSettings();
  if (!s) redirect(deleted ? "/setup?deleted=1" : "/setup");
  if (await getMe()) redirect(next ?? "/");
  const residents = (await getResidents())
    .filter((r) => r.active)
    .map((r) => ({ handle: r.handle, name: r.name.split(" ")[0], avatar_style: r.avatar_style, avatar_seed: r.avatar_seed, avatar_bg: r.avatar_bg }));
  return (
    <AuthShell title={s.house_name} subtitle="Who's checking in?">
      {deleted && <p role="status" className="mb-4 tile bg-panel-2 p-3 text-center text-sm">Your account and its data were deleted. Thanks for everything you did for the house ✦</p>}
      <BiometricLogin houseName={s.house_name} next={next} />
      <LoginForm residents={residents} next={next} />
      <ApplicantLogin />
      <p className="mt-8 text-center text-sm text-muted">
        New here? <Link href="/join" className="tap-link font-semibold text-lime underline-offset-4 hover:underline">Join the house</Link>
      </p>
      <p className="mt-6 flex justify-center gap-4 text-xs text-muted">
        <Link href="/support" className="tap-link">Support</Link>
        <Link href="/privacy" className="tap-link">Privacy</Link>
      </p>
    </AuthShell>
  );
}
