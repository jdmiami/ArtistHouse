export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getMessenger } from "@/lib/messages";
import { resolveThread, ThreadScreen } from "@/components/Messages";
import { WaitingPoll } from "../../Waiting";

export const metadata = { title: "Private message" };

export default async function WelcomeMessage({ params }: { params: Promise<{ key: string }> }) {
  const me = await getMessenger();
  if (!me) redirect("/welcome");
  const { key } = await params;
  if (!me.applicant) redirect(`/messages/${encodeURIComponent(key)}`);
  const r = await resolveThread(me, key);
  if (!r) redirect("/welcome/messages");
  if ("redirect" in r) redirect(`/welcome/messages/${r.redirect}`);
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 pb-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <WaitingPoll />
      <ThreadScreen me={me} base="/welcome/messages" {...r} dock={false} />
    </main>
  );
}
