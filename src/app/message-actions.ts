"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { changed, isUuid } from "@/lib/form";
import { findThreadWith, getManagers, getMessenger, getThread, type PrivateMessage } from "@/lib/messages";
import { notifyLater } from "@/lib/push";

const PER_HOUR = { resident: 60, applicant: 20 };

/** Write to a manager (`to` = their handle, starts the conversation) or in a thread you're already in. */
export async function sendPrivate(target: { thread?: string; to?: string }, text: string): Promise<{ error?: string; thread?: string; message?: PrivateMessage }> {
  const me = await getMessenger();
  if (!me) return { error: "Sign in to send this." };
  const body = String(text ?? "").trim().slice(0, 2000);
  if (!body) return { error: "Say something first." };

  let id: string | null = null;
  let otherId: string;
  if (target?.thread && isUuid(target.thread)) {
    const t = await getThread(me, target.thread);
    if (!t) return { error: "That conversation isn't available." };
    if (t.closed) return { error: t.closed };
    id = t.id;
    otherId = t.other.id;
  } else {
    const manager = (await getManagers(me)).find((m) => m.handle === target?.to);
    if (!manager) return { error: "Pick a manager to write to." };
    otherId = manager.id;
    id = await findThreadWith(me, manager);
  }

  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db().from("private_messages").select("id", { count: "exact", head: true }).eq("author_id", me.id).gt("created_at", hourAgo);
  if ((count ?? 0) >= (me.applicant ? PER_HOUR.applicant : PER_HOUR.resident)) return { error: "That's a lot of messages at once. Give it an hour." };

  if (!id) {
    // Two quick taps: the unique pair keeps it one conversation.
    await db().from("private_threads").upsert({ person_id: me.id, manager_id: otherId }, { onConflict: "person_id,manager_id", ignoreDuplicates: true });
    const { data } = await db().from("private_threads").select("id").eq("person_id", me.id).eq("manager_id", otherId).maybeSingle();
    if (!data) return { error: "Couldn't send. Try again." };
    id = data.id as string;
  }
  const { data: m, error } = await db().from("private_messages").insert({ thread_id: id, author_id: me.id, body }).select("id,author_id,body,created_at").single();
  if (error) return { error: "Couldn't send. Try again." };
  await db().from("private_threads").update({ last_at: m.created_at, last_by: me.id }).eq("id", id);

  // The alert never carries the message itself: lock screens are public.
  notifyLater([otherId], "private", { title: `✉️ Private message from ${me.name.split(" ")[0]}`, body: "Open the app to read it.", url: `/messages/${id}`, tag: `private-${id}` });
  await changed();
  return { thread: id, message: m as PrivateMessage };
}

/** You can take back your own messages. */
export async function deletePrivate(messageId: string) {
  const me = await getMessenger();
  if (!me || !isUuid(messageId)) return;
  await db().from("private_messages").delete().eq("id", messageId).eq("author_id", me.id);
  await changed();
}

/** Read up to this message. Anything newer stays unread. */
export async function markPrivateSeen(threadId: string, messageId: string) {
  const me = await getMessenger();
  if (!me || !isUuid(threadId) || !isUuid(messageId)) return;
  const t = await getThread(me, threadId);
  if (!t) return;
  const { data: m } = await db().from("private_messages").select("created_at").eq("id", messageId).eq("thread_id", t.id).maybeSingle();
  if (!m) return;
  await db().from("private_threads").update(t.asManager ? { manager_seen_at: m.created_at } : { person_seen_at: m.created_at }).eq("id", t.id);
  revalidatePath("/", "layout");
}
