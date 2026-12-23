export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getMessenger } from "@/lib/messages";
import { MessageHome } from "@/components/Messages";
import { BackLink, PageHead } from "@/components/Zine";
import { WaitingPoll } from "../Waiting";

export const metadata = { title: "Private messages" };

/** The same private messages, for people who aren't in the house yet. */
export default async function WelcomeMessages() {
  const me = await getMessenger();
  if (!me) redirect("/welcome");
  if (!me.applicant) redirect("/messages");
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <WaitingPoll />
      <BackLink href="/welcome">Back</BackLink>
      <div className="mb-5 mt-2"><PageHead title="Message a manager" /></div>
      <MessageHome me={me} base="/welcome/messages" />
    </main>
  );
}
