export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/data";
import { AuthShell } from "@/components/AuthShell";
import { JoinForm } from "./JoinForm";

export default async function JoinPage() {
  const s = await getSettings();
  if (!s) redirect("/setup");
  return (
    <AuthShell title={`Move into ${s.house_name}`} subtitle="Make your character. Ask a steward for the invite code.">
      <JoinForm />
      <p className="mt-6 text-center text-sm text-muted">
        Already a resident? <Link href="/login" className="text-lime underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
