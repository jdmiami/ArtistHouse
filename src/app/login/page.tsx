export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getResidents, getSettings } from "@/lib/data";
import { getMe } from "@/lib/session";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const s = await getSettings();
  if (!s) redirect("/setup");
  if (await getMe()) redirect("/");
  const residents = (await getResidents())
    .filter((r) => r.active)
    .map((r) => ({ handle: r.handle, name: r.name.split(" ")[0], avatar_style: r.avatar_style, avatar_seed: r.avatar_seed, avatar_bg: r.avatar_bg }));
  return (
    <AuthShell title={s.house_name} subtitle="Who's checking in?">
      <LoginForm residents={residents} />
      <p className="mt-8 text-center text-sm text-muted">
        New here? <Link href="/join" className="text-lime underline-offset-4 hover:underline">Join the house</Link>
      </p>
    </AuthShell>
  );
}
