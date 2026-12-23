import { notFound, redirect } from "next/navigation";
import { requireMe } from "@/lib/session";
import { getMessenger } from "@/lib/messages";
import { resolveThread, ThreadScreen } from "@/components/Messages";

export const metadata = { title: "Private message" };

export default async function MessagePage({ params }: { params: Promise<{ key: string }> }) {
  await requireMe();
  const me = await getMessenger();
  if (!me) redirect("/login");
  const r = await resolveThread(me, (await params).key);
  if (!r) notFound();
  if ("redirect" in r) redirect(`/messages/${r.redirect}`);
  return <div className="mx-auto max-w-2xl"><ThreadScreen me={me} base="/messages" {...r} dock /></div>;
}
