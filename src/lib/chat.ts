import "server-only";
import { db } from "./db";

export type ChatMessage = {
  id: string;
  quest_id: string | null;
  author_id: string | null;
  body: string;
  mentions: string[];
  photo: { w: number | null; h: number | null } | null;
  created_at: string;
};

const COLS = "id,quest_id,author_id,body,mentions,photo_mime,photo_w,photo_h,created_at";
type Row = { id: string; quest_id: string | null; author_id: string | null; body: string; mentions: string[] | null; photo_mime: string | null; photo_w: number | null; photo_h: number | null; created_at: string };
const shape = (r: Row): ChatMessage => ({
  id: r.id,
  quest_id: r.quest_id,
  author_id: r.author_id,
  body: r.body,
  mentions: r.mentions ?? [],
  photo: r.photo_mime ? { w: r.photo_w, h: r.photo_h } : null,
  created_at: r.created_at,
});

/** The newest messages of the house chat (questId null) or of a quest, oldest first. Photo bytes stay on the server. */
export async function getChat(questId: string | null, limit = 120): Promise<ChatMessage[]> {
  let q = db().from("chat_messages").select(COLS).order("created_at", { ascending: false }).limit(limit);
  q = questId ? q.eq("quest_id", questId) : q.is("quest_id", null);
  const { data } = await q;
  return ((data ?? []) as Row[]).map(shape).reverse();
}

export async function unreadHouseChat(residentId: string, seenAt: string | null | undefined) {
  if (!seenAt) return 0;
  const { count } = await db()
    .from("chat_messages")
    .select("id", { count: "exact", head: true })
    .is("quest_id", null)
    .gt("created_at", seenAt)
    .neq("author_id", residentId);
  return count ?? 0;
}

/** @handles in a message, matched to residents. */
export function findMentions(body: string, residents: { id: string; handle: string }[]) {
  const handles = new Set([...body.matchAll(/@([a-z0-9][a-z0-9-]{0,40})/gi)].map((m) => m[1].toLowerCase()));
  return residents.filter((r) => handles.has(r.handle.toLowerCase())).map((r) => r.id);
}
