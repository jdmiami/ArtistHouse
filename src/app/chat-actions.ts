"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getHouse } from "@/lib/data";
import { requireMe, can } from "@/lib/session";
import { notifyLater } from "@/lib/push";
import { findMentions, type ChatMessage } from "@/lib/chat";
import { changed, isUuid, num, PHOTO_TYPES, str } from "@/lib/form";

/** Post to the house chat or a quest's chat. Text, a photo, or both. @handle pings that person. */
export async function sendChat(f: FormData): Promise<{ error?: string; message?: ChatMessage }> {
  const me = await requireMe();
  const questRaw = str(f, "quest_id", 40);
  const quest_id = questRaw && isUuid(questRaw) ? questRaw : null;
  const body = str(f, "body", 2000);
  const file = f.get("photo");
  const hasPhoto = file instanceof File && file.size > 0;
  if (!body && !hasPhoto) return { error: "Say something first." };
  if (hasPhoto) {
    if (!PHOTO_TYPES.includes(file.type as (typeof PHOTO_TYPES)[number])) return { error: "Use a JPEG, WebP or PNG photo." };
    if (file.size > 1_100_000) return { error: "That photo is too big — try again." };
  }
  let quest: { title: string; assignee_id: string | null; created_by: string | null } | null = null;
  if (quest_id) {
    const { data } = await db().from("quests").select("title,assignee_id,created_by").eq("id", quest_id).maybeSingle();
    if (!data) return { error: "Quest not found." };
    quest = data;
  }
  const h = await getHouse();
  const mentions = findMentions(body, h.active).filter((id) => id !== me.id);
  const row = {
    quest_id,
    author_id: me.id,
    body,
    mentions,
    ...(hasPhoto
      ? {
          photo_mime: file.type,
          photo_data: Buffer.from(await file.arrayBuffer()).toString("base64"),
          photo_w: Math.round(num(f, "width", 0)) || null,
          photo_h: Math.round(num(f, "height", 0)) || null,
        }
      : {}),
  };
  const { data, error } = await db().from("chat_messages").insert(row).select("id,created_at").single();
  if (error) return { error: "Couldn't send. Try again." };

  const first = me.name.split(" ")[0];
  const text = body || "📷 Photo";
  const url = quest_id ? `/quests/${quest_id}#chat` : "/chat";
  if (mentions.length)
    notifyLater(mentions, "chat", { title: `💬 ${first} mentioned you${quest ? ` · ${quest.title}` : ""}`, body: text.slice(0, 140), url, tag: `chat-${quest_id ?? "house"}` });
  if (quest) {
    const watchers = [quest.assignee_id, quest.created_by].filter((id): id is string => !!id && id !== me.id && !mentions.includes(id));
    notifyLater(watchers, "chat", { title: `💬 ${first} on “${quest.title}”`, body: text.slice(0, 140), url, tag: `chat-${quest_id}` });
  } else {
    await db().from("residents").update({ chat_seen_at: new Date().toISOString() }).eq("id", me.id);
  }
  await changed();
  return {
    message: { id: data.id, quest_id, author_id: me.id, body, mentions, photo: hasPhoto ? { w: row.photo_w ?? null, h: row.photo_h ?? null } : null, created_at: data.created_at },
  };
}

export async function deleteChat(id: string) {
  const me = await requireMe();
  if (!isUuid(id)) return;
  const { data: m } = await db().from("chat_messages").select("author_id").eq("id", id).maybeSingle();
  if (!m || (m.author_id !== me.id && !can(me, "people"))) return;
  await db().from("chat_messages").delete().eq("id", id);
  await changed();
}

/** Opening the house chat clears the unread dot. */
export async function markChatSeen() {
  const me = await requireMe();
  await db().from("residents").update({ chat_seen_at: new Date().toISOString() }).eq("id", me.id);
  revalidatePath("/", "layout");
}
