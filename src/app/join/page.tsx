export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/data";
import { checkInvite } from "@/lib/invite";
import { AuthShell } from "@/components/AuthShell";
import { JoinForm } from "./JoinForm";

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const s = await getSettings();
  if (!s) redirect("/setup");
  const { t } = await searchParams;
  const check = t ? await checkInvite(t) : null;
  const invite = check?.ok ? { token: t!, by: check.by } : null;
  const problem = check && !check.ok
    ? check.reason === "invalid" ? "That invite link isn't valid." : `That invite link ${check.reason === "expired" ? "has expired" : "was cancelled"}.`
    : null;
  return (
    <AuthShell
      title={`Move into ${s.house_name}`}
      subtitle={invite ? `${invite.by ? `${invite.by} invited you.` : "You're invited."} Make your character.` : "Make your character. Ask a steward for the invite code."}
    >
      {problem && (
        <p role="alert" className="card mb-4 border-amber/40 p-3 text-sm text-amber">
          {problem} Ask for a new QR, or type the house code below.
        </p>
      )}
      <JoinForm invite={invite?.token} />
      <p className="mt-6 text-center text-sm text-muted">
        Already a resident? <Link href="/login" className="text-lime underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
