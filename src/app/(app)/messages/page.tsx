import { redirect } from "next/navigation";
import { requireMe } from "@/lib/session";
import { getMessenger, unreadPrivate } from "@/lib/messages";
import { ChatTabs, MessageHome } from "@/components/Messages";
import { PageHead } from "@/components/Zine";

export const metadata = { title: "Private messages" };

export default async function MessagesPage() {
  await requireMe();
  const me = await getMessenger();
  if (!me) redirect("/login");
  return (
    <div className="mx-auto max-w-2xl">
      <ChatTabs on="private" unread={await unreadPrivate(me)} />
      <div className="mb-5"><PageHead title="Private messages" /></div>
      <MessageHome me={me} base="/messages" />
    </div>
  );
}
