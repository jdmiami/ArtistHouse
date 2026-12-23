import "server-only";
import { cache } from "react";
import { db } from "./db";
import { can, capsOf, titleById } from "./roles";
import { getApplicant, getMe } from "./session";

/** Private messages. Every read and write goes through the rules in this file: only the person who wrote, and the one manager they picked. */

export type Contact = {
  id: string;
  name: string;
  handle: string;
  avatar_style: string;
  avatar_seed: string;
  avatar_bg: string;
  role: "admin" | "steward" | "resident";
  titles: string[] | null;
  status: string;
  active: boolean;
};
export type PrivateMessage = { id: string; author_id: string; body: string; created_at: string };
type ThreadRow = { id: string; person_id: string; manager_id: string; last_at: string | null; last_by: string | null; person_seen_at: string | null; manager_seen_at: string | null };
export type Messenger = { id: string; name: string; applicant: boolean; manager: boolean; self: Contact };
export type ThreadView = { id: string; other: Contact; asManager: boolean; lastAt: string; unread: boolean; closed: string | null };

const CONTACT = "id,name,handle,avatar_style,avatar_seed,avatar_bg,role,titles,status,active";
const THREAD = "id,person_id,manager_id,last_at,last_by,person_seen_at,manager_seen_at";

const isLivingHere = (c: Contact) => c.active && c.status === "member";

/** Residents can write to anyone with a house role. Applicants only to hosts, the people who can see applications anyway. */
const canAnswer = (manager: Contact, person: Pick<Contact, "status">) =>
  isLivingHere(manager) && (person.status === "member" ? capsOf(manager).size > 0 : can(manager, "people"));

export const roleLabel = (c: Pick<Contact, "role" | "titles">) => {
  const titles = (c.titles ?? []).map((t) => titleById(t)?.label).filter(Boolean);
  return titles.length ? titles.join(" · ") : c.role === "admin" ? "House admin" : c.role === "steward" ? "Steward" : "";
};

async function contacts(ids: string[]) {
  if (!ids.length) return new Map<string, Contact>();
  const { data } = await db().from("residents").select(CONTACT).in("id", [...new Set(ids)]);
  return new Map(((data ?? []) as Contact[]).map((c) => [c.id, c]));
}

/** Whoever is signed in and may use private messages: residents, and people whose application is waiting or was declined. */
export const getMessenger = cache(async (): Promise<Messenger | null> => {
  const id = (await getMe())?.id ?? (await getApplicant())?.id;
  if (!id) return null;
  const self = (await contacts([id])).get(id);
  if (!self) return null;
  const applicant = self.status !== "member";
  if (!applicant && !self.active) return null; // paused account
  return { id, name: self.name, applicant, manager: !applicant && capsOf(self).size > 0, self };
});

/** The managers this person can pick from, A→Z. */
export async function getManagers(me: Messenger): Promise<Contact[]> {
  const { data } = await db().from("residents").select(CONTACT).eq("status", "member").eq("active", true).neq("id", me.id).order("name");
  return ((data ?? []) as Contact[]).filter((c) => canAnswer(c, me.self));
}

/** Can this signed-in person open this thread, and if they can't write in it any more, why not? */
function access(t: ThreadRow, me: Messenger, other: Contact | undefined): { asManager: boolean; closed: string | null } | null {
  if (!other) return null;
  const first = other.name.split(" ")[0];
  if (t.person_id === me.id) return { asManager: false, closed: canAnswer(other, me.self) ? null : `${first} isn't a manager any more, so they can't read this now. Pick someone else.` };
  if (t.manager_id === me.id && canAnswer(me.self, other)) return { asManager: true, closed: other.status === "member" && !other.active ? `${first}'s account is paused, so they can't read this now.` : null };
  return null;
}

const isUnread = (t: ThreadRow, asManager: boolean, meId: string) => {
  const seen = asManager ? t.manager_seen_at : t.person_seen_at;
  return !!t.last_at && t.last_by !== meId && (!seen || Date.parse(seen) < Date.parse(t.last_at));
};

export const getThreads = cache(async (me: Messenger): Promise<ThreadView[]> => {
  const { data } = await db().from("private_threads").select(THREAD).or(`person_id.eq.${me.id},manager_id.eq.${me.id}`).not("last_at", "is", null).order("last_at", { ascending: false }).limit(300);
  const rows = (data ?? []) as ThreadRow[];
  const people = await contacts(rows.map((t) => (t.person_id === me.id ? t.manager_id : t.person_id)));
  return rows.flatMap((t) => {
    const other = people.get(t.person_id === me.id ? t.manager_id : t.person_id);
    const a = access(t, me, other);
    return a ? [{ id: t.id, other: other!, asManager: a.asManager, lastAt: t.last_at!, unread: isUnread(t, a.asManager, me.id), closed: a.closed }] : [];
  });
});

/** Conversations with something new in them. */
export async function unreadPrivate(me: Messenger | null) {
  return me ? (await getThreads(me)).filter((t) => t.unread).length : 0;
}

/** One thread, or null when it doesn't exist or isn't theirs (the two look the same on purpose). */
export async function getThread(me: Messenger, id: string) {
  const { data } = await db().from("private_threads").select(THREAD).eq("id", id).maybeSingle();
  const t = data as ThreadRow | null;
  if (!t || (t.person_id !== me.id && t.manager_id !== me.id)) return null;
  const otherId = t.person_id === me.id ? t.manager_id : t.person_id;
  const other = (await contacts([otherId])).get(otherId);
  const a = access(t, me, other);
  return a ? { id: t.id, other: other!, ...a } : null;
}

/** The newest messages, oldest first. Call only with a thread from getThread(). */
export async function getMessages(threadId: string, limit = 200): Promise<PrivateMessage[]> {
  const { data } = await db().from("private_messages").select("id,author_id,body,created_at").eq("thread_id", threadId).order("created_at", { ascending: false }).limit(limit);
  return ((data ?? []) as PrivateMessage[]).reverse();
}

/** The thread these two already have, whichever of them started it. */
export async function findThreadWith(me: Messenger, manager: Contact) {
  return (await getThreads(me)).find((t) => t.other.id === manager.id)?.id ?? null;
}
