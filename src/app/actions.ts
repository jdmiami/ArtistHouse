"use server";

import { createHash, randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { broadcastChange, db } from "@/lib/db";
import { getHouse, getSettings, logActivity, suggestAssignee, workKindForQuest } from "@/lib/data";
import { hashPin, validPin, verifyPin } from "@/lib/pin";
import { createSession, destroySession, requireMe } from "@/lib/session";
import { can, canRunProject, capsOf, TITLES } from "@/lib/roles";
import { completeQuestById } from "@/lib/commands";
import { isPushEndpoint, notifyLater, sendPush, TOPICS, type Topic } from "@/lib/push";
import { fmtHours } from "@/lib/game";
import { safeNext } from "@/lib/next";
import { checkInvite } from "@/lib/invite";
import {
  addDaysISO,
  AVATAR_BGS,
  AVATAR_STYLES,
  CATEGORIES,
  isTimeZone,
  PRIORITIES,
  RECURRENCES,
  slugify,
  STATUSES,
  todayISO,
  ZONES,
  type QuestStatus,
} from "@/lib/game";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (f: FormData, k: string, max = 500) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};
const num = (f: FormData, k: string, d: number) => {
  const n = Number(f.get(k));
  return Number.isFinite(n) && String(f.get(k) ?? "").trim() !== "" ? n : d;
};
const oneOf = <T extends string>(v: string, list: readonly T[], d: T): T => ((list as readonly string[]).includes(v) ? (v as T) : d);
const dateOrNull = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

async function changed() {
  revalidatePath("/", "layout");
  await broadcastChange();
}

async function uniqueHandle(base: string) {
  const { data } = await db().from("residents").select("handle").like("handle", `${base}%`);
  const taken = new Set((data ?? []).map((r) => r.handle));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/** Lead/maintainer of the quest's project (or a project above it), or anyone with the matching house capability. */
async function canRunQuest(me: Awaited<ReturnType<typeof requireMe>>, questId: string, cap: "quests") {
  if (can(me, cap)) return true;
  const { data: q } = await db().from("quests").select("project_id").eq("id", questId).maybeSingle();
  return !!q?.project_id && (await canRunProjectId(me, q.project_id));
}
async function canRunProjectId(me: Awaited<ReturnType<typeof requireMe>>, projectId: string) {
  const h = await getHouse();
  const p = h.projects.find((x) => x.id === projectId);
  return !!p && canRunProject(me, p, h.projects, h.members);
}

// ---------------- Onboarding ----------------

const STARTER_QUESTS = [
  { title: "Take out trash & recycling", zone: "kitchen", category: "cleaning", points: 5, est_minutes: 15, recurrence: "weekly" },
  { title: "Deep clean the kitchen", zone: "kitchen", category: "cleaning", points: 20, est_minutes: 90, recurrence: "weekly" },
  { title: "Clean bathrooms", zone: "bathrooms", category: "cleaning", points: 15, est_minutes: 60, recurrence: "weekly" },
  { title: "Water the garden", zone: "garden", category: "garden", points: 5, est_minutes: 20, recurrence: "daily" },
  { title: "Sweep & mop the studios", zone: "studio", category: "cleaning", points: 15, est_minutes: 45, recurrence: "weekly" },
  { title: "Restock toilet paper & soap", zone: "bathrooms", category: "errand", points: 5, est_minutes: 20, recurrence: "biweekly" },
  { title: "Check smoke detectors & fire extinguishers", zone: "common", category: "maintenance", points: 10, est_minutes: 30, recurrence: "monthly" },
  { title: "Clear gutters", zone: "exterior", category: "maintenance", points: 30, est_minutes: 120, recurrence: "monthly", priority: "high" },
  { title: "Organize the workshop tool wall", zone: "workshop", category: "maintenance", points: 20, est_minutes: 90, recurrence: "none" },
  { title: "Patch & paint gallery walls between shows", zone: "gallery", category: "repair", points: 25, est_minutes: 120, recurrence: "none" },
];

export async function setupHouse(_: FormState, f: FormData): Promise<FormState> {
  if (await getSettings()) return { error: "This house is already set up. Sign in instead." };
  const houseName = str(f, "house_name", 80) || "Artist House";
  const invite = str(f, "invite_code", 40);
  const name = str(f, "name", 60);
  const pin = str(f, "pin", 8);
  if (!name) return { error: "Your name is required." };
  if (invite.length < 4) return { error: "Invite code needs at least 4 characters." };
  if (!validPin(pin)) return { error: "PIN must be 4–8 digits." };
  const sb = db();
  const { error: e1 } = await sb.from("house_settings").insert({ id: 1, house_name: houseName, invite_code: invite, timezone: isTimeZone(str(f, "timezone", 64)) ? str(f, "timezone", 64) : "UTC" });
  if (e1) return { error: e1.message };
  const { data: me, error } = await sb
    .from("residents")
    .insert({
      name,
      handle: slugify(name),
      pin_hash: await hashPin(pin),
      role: "admin",
      avatar_style: oneOf(str(f, "avatar_style"), AVATAR_STYLES, "adventurer"),
      avatar_seed: name + Math.random().toString(36).slice(2, 6),
      weekly_commitment_hours: num(f, "hours", 8),
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  if (f.get("seed") === "on") {
    await sb.from("quests").insert(
      STARTER_QUESTS.map((q, i) => ({ priority: "normal", ...q, created_by: me.id, due_date: addDaysISO(todayISO(), (i % 6) + 1) })),
    );
  }
  await logActivity(me.id, "joined", `${name} founded ${houseName} 🏠`);
  await createSession(me.id);
  redirect("/");
}

export async function joinHouse(_: FormState, f: FormData): Promise<FormState> {
  const settings = await getSettings();
  if (!settings) redirect("/setup");
  const ticket = str(f, "invite_token", 1000);
  if (ticket) {
    const c = await checkInvite(ticket);
    if (!c.ok) return { error: c.reason === "invalid" ? "That invite link isn't valid. Ask for a new one." : `That invite link ${c.reason === "expired" ? "expired" : "was cancelled"}. Ask for a new one, or use the house code.` };
  } else if (str(f, "invite_code", 40).toLowerCase() !== settings.invite_code.toLowerCase()) return { error: "That invite code doesn't match. Ask a steward." };
  const name = str(f, "name", 60);
  const pin = str(f, "pin", 8);
  if (!name) return { error: "Name is required." };
  if (!validPin(pin)) return { error: "PIN must be 4–8 digits." };
  const { data: me, error } = await db()
    .from("residents")
    .insert({
      name,
      handle: await uniqueHandle(slugify(name)),
      pin_hash: await hashPin(pin),
      practice: str(f, "practice", 80) || null,
      avatar_style: oneOf(str(f, "avatar_style"), AVATAR_STYLES, "adventurer"),
      avatar_seed: str(f, "avatar_seed", 64) || name,
      avatar_bg: oneOf(str(f, "avatar_bg"), AVATAR_BGS, "c6ff3d"),
      weekly_commitment_hours: Math.max(0, Math.min(60, num(f, "hours", 8))),
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await logActivity(me.id, "joined", `${name} moved in 👋`);
  await createSession(me.id);
  await changed();
  redirect("/");
}

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const handle = str(f, "handle", 40);
  const pin = str(f, "pin", 8);
  const sb = db();
  const { data: r } = await sb.from("residents").select("id,pin_hash,failed_pins,locked_until,active").eq("handle", handle).maybeSingle();
  if (!r || !r.active) return { error: "Unknown resident." };
  if (r.locked_until && Date.parse(r.locked_until) > Date.now())
    return { error: `Too many tries. Locked for ${Math.ceil((Date.parse(r.locked_until) - Date.now()) / 60000)} min.` };
  if (!(await verifyPin(pin, r.pin_hash))) {
    const fails = (r.failed_pins ?? 0) + 1;
    await sb
      .from("residents")
      .update({ failed_pins: fails, locked_until: fails >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null })
      .eq("id", r.id);
    return { error: fails >= 5 ? "Too many tries — locked for 15 minutes." : `Wrong PIN (${5 - fails} tries left).` };
  }
  await sb.from("residents").update({ failed_pins: 0, locked_until: null }).eq("id", r.id);
  await createSession(r.id);
  redirect(safeNext(str(f, "next", 300)) ?? "/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

/**
 * Delete my account for real (App Store 5.1.1(v), Google Play account deletion): the resident row, their hours,
 * kudos received, comments and log lines go; quests and projects they touched stay, unassigned.
 * If they were the last admin, the longest-standing remaining resident becomes admin.
 * If they were the last resident, the whole house is wiped and the app goes back to setup.
 */
export async function deleteMyAccount(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (str(f, "confirm", 20).toUpperCase() !== "DELETE") return { error: "Type DELETE to confirm." };
  const { data: row } = await db().from("residents").select("pin_hash").eq("id", me.id).single();
  if (!row || !(await verifyPin(str(f, "pin", 8), row.pin_hash))) return { error: "That PIN doesn't match." };

  const { data: others } = await db().from("residents").select("id,role,titles,active,created_at").neq("id", me.id).order("created_at");
  const remaining = (others ?? []).filter((r) => r.active);

  if (!remaining.length) {
    // Last one out: the house itself goes.
    for (const t of ["activity", "kudos", "work_logs", "quest_photos", "quest_comments", "chat_messages", "quests", "perks", "projects"]) await db().from(t).delete().not("id", "is", null);
    await db().from("residents").delete().not("id", "is", null);
    await db().from("house_settings").delete().not("id", "is", null);
  } else {
    // Never leave the house without someone who can manage people.
    if (can(me, "people") && !remaining.some((r) => capsOf(r).has("people"))) {
      const heir = remaining.find((r) => r.role === "steward" || (r.titles ?? []).length) ?? remaining[0];
      await db().from("residents").update({ role: "admin" }).eq("id", heir.id);
    }
    await db().from("quest_comments").delete().eq("author_id", me.id);
    await db().from("chat_messages").delete().eq("author_id", me.id);
    await db().from("kudos").delete().eq("from_id", me.id);
    await db().from("activity").delete().eq("actor_id", me.id);
    // Other people's log lines can still name them ("… sent kudos to Sam"): scrub the name.
    const { data: mentions } = await db().from("activity").select("id,summary").ilike("summary", `%${me.name}%`);
    for (const m of mentions ?? []) await db().from("activity").update({ summary: m.summary.split(me.name).join("a former resident") }).eq("id", m.id);
    const { error } = await db().from("residents").delete().eq("id", me.id); // work_logs + kudos received cascade
    if (error) return { error: "Couldn't delete the account. Try again." };
  }
  await destroySession();
  await changed();
  redirect(remaining.length ? "/login?deleted=1" : "/setup");
}

// ---------------- Quests ----------------

function questFields(f: FormData) {
  return {
    title: str(f, "title", 140),
    description: str(f, "description", 4000) || null,
    zone: oneOf(str(f, "zone"), ZONES.map((z) => z.id), "common"),
    category: oneOf(str(f, "category"), CATEGORIES.map((c) => c.id), "maintenance"),
    priority: oneOf(str(f, "priority"), PRIORITIES.map((p) => p.id), "normal"),
    points: Math.max(1, Math.min(200, Math.round(num(f, "points", 10)))),
    est_minutes: Math.max(5, Math.min(24 * 60, Math.round(num(f, "est_minutes", 30)))),
    due_date: dateOrNull(str(f, "due_date")),
    recurrence: oneOf(str(f, "recurrence"), RECURRENCES.map((r) => r.id), "none"),
    project_id: str(f, "project_id") || null,
  };
}

export async function createQuest(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const fields = questFields(f);
  if (!fields.title) return { error: "Give the quest a title." };
  let assignee_id: string | null = str(f, "assignee_id") || null;
  if (assignee_id === "auto") assignee_id = suggestAssignee(await getHouse())?.r.id ?? null;
  if (assignee_id === "me") assignee_id = me.id;
  const { data, error } = await db()
    .from("quests")
    .insert({ ...fields, assignee_id, created_by: me.id })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await logActivity(me.id, "created", `${me.name} posted quest “${fields.title}”`, `/quests/${data.id}`);
  if (assignee_id !== me.id) notifyLater([assignee_id], "assigned", { title: `🗡️ ${me.name} gave you a quest`, body: fields.title, url: `/quests/${data.id}`, tag: `quest-${data.id}` });
  await changed();
  return { ok: `Quest posted: ${fields.title}` };
}

export async function updateQuest(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const id = str(f, "id");
  const fields = questFields(f);
  if (!fields.title) return { error: "Title required." };
  const { data: cur } = await db().from("quests").select("created_by,assignee_id").eq("id", id).maybeSingle();
  if (!cur) return { error: "Quest not found." };
  if (cur.created_by !== me.id && cur.assignee_id !== me.id && !(await canRunQuest(me, id, "quests")))
    return { error: "Only the quest's creator, its assignee, the project's leads or the property manager can edit it." };
  const raw = str(f, "assignee_id") || null;
  const assignee_id = raw === "me" ? me.id : raw;
  const { error } = await db().from("quests").update({ ...fields, assignee_id }).eq("id", id);
  if (error) return { error: error.message };
  if (assignee_id && assignee_id !== cur.assignee_id && assignee_id !== me.id)
    notifyLater([assignee_id], "assigned", { title: `🗡️ ${me.name} gave you a quest`, body: fields.title, url: `/quests/${id}`, tag: `quest-${id}` });
  await logActivity(me.id, "updated", `${me.name} edited “${fields.title}”`, `/quests/${id}`);
  await changed();
  return { ok: "Saved." };
}

export async function setQuestStatus(id: string, status: QuestStatus) {
  const me = await requireMe();
  if (!STATUSES.some((s) => s.id === status)) return;
  if (status === "done") {
    await completeQuestById(id, me);
  } else {
    const patch: Record<string, unknown> = { status, completed_at: null, completed_by: null };
    if (status === "doing") patch.started_at = new Date().toISOString();
    const { data: q } = await db().from("quests").select("title,assignee_id").eq("id", id).maybeSingle();
    if (!q) return;
    if (status === "doing" && !q.assignee_id) patch.assignee_id = me.id;
    await db().from("quests").update(patch).eq("id", id);
    await logActivity(me.id, "moved", `${me.name} moved “${q.title}” → ${STATUSES.find((s) => s.id === status)!.label}`, `/quests/${id}`);
  }
  await changed();
}

export async function claimQuest(id: string) {
  const me = await requireMe();
  const { data: q } = await db().from("quests").select("title").eq("id", id).maybeSingle();
  if (!q) return;
  await db().from("quests").update({ assignee_id: me.id, status: "doing", started_at: new Date().toISOString() }).eq("id", id);
  await logActivity(me.id, "claimed", `${me.name} took on “${q.title}”`, `/quests/${id}`);
  await changed();
}

export async function completeQuest(id: string, logMinutes?: number) {
  const me = await requireMe();
  await completeQuestById(id, me);
  if (logMinutes && logMinutes > 0) {
    const { data: q } = await db().from("quests").select("title").eq("id", id).maybeSingle();
    await db().from("work_logs").insert({ resident_id: me.id, quest_id: id, minutes: Math.round(Math.min(logMinutes, 960)), note: q?.title ?? null, work_date: todayISO(), kind: await workKindForQuest(id) });
  }
  await changed();
}

export async function verifyQuest(id: string) {
  const me = await requireMe();
  if (!(await canRunQuest(me, id, "quests"))) return;
  await db().from("quests").update({ verified_by: me.id }).eq("id", id);
  await changed();
}

export async function deleteQuest(id: string) {
  const me = await requireMe();
  const { data: q } = await db().from("quests").select("title,created_by").eq("id", id).maybeSingle();
  if (!q || (q.created_by !== me.id && !(await canRunQuest(me, id, "quests")))) return;
  await db().from("quests").delete().eq("id", id);
  await logActivity(me.id, "deleted", `${me.name} removed quest “${q.title}”`);
  await changed();
  redirect("/quests");
}

// ---------------- Projects ----------------

export async function createProject(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const title = str(f, "title", 100);
  if (!title) return { error: "Project needs a title." };
  const parent_id = str(f, "parent_id") || null;
  if (parent_id && !(await canRunProjectId(me, parent_id))) return { error: "Only the parent project's lead or maintainers can add a sub-project." };
  const { data, error } = await db()
    .from("projects")
    .insert({
      title,
      description: str(f, "description", 4000) || null,
      emoji: str(f, "emoji", 8) || "🛠️",
      color: /^#[0-9a-f]{6}$/i.test(str(f, "color")) ? str(f, "color") : "#3df2ff",
      lead_id: str(f, "lead_id") || me.id,
      due_date: dateOrNull(str(f, "due_date")),
      status: oneOf(str(f, "status"), ["idea", "active", "paused", "done"] as const, "active"),
      created_by: me.id,
      parent_id,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await logActivity(me.id, "created", `${me.name} started ${parent_id ? "sub-project" : "project"} “${title}”`, `/projects/${data.id}`);
  await changed();
  redirect(`/projects/${data.id}`);
}

export async function updateProject(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const id = str(f, "id");
  const title = str(f, "title", 100);
  if (!title) return { error: "Title required." };
  if (!(await canRunProjectId(me, id))) return { error: "Only the project's lead, its maintainers or the property manager can edit it." };
  const { error } = await db()
    .from("projects")
    .update({
      title,
      description: str(f, "description", 4000) || null,
      emoji: str(f, "emoji", 8) || "🛠️",
      color: /^#[0-9a-f]{6}$/i.test(str(f, "color")) ? str(f, "color") : "#3df2ff",
      lead_id: str(f, "lead_id") || null,
      due_date: dateOrNull(str(f, "due_date")),
      status: oneOf(str(f, "status"), ["idea", "active", "paused", "done"] as const, "active"),
    })
    .eq("id", id);
  if (error) return { error: error.message };
  await logActivity(me.id, "updated", `${me.name} updated project “${title}”`, `/projects/${id}`);
  await changed();
  return { ok: "Saved." };
}

// ---------------- Work exchange ----------------

export async function logHours(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const hours = num(f, "hours", 0);
  const minutes = Math.round(hours * 60);
  if (minutes <= 0 || minutes > 16 * 60) return { error: "Hours must be between 0 and 16." };
  const note = str(f, "note", 300);
  // Offline-queued entries carry a client id: a retried sync of the same entry is accepted but not recorded twice.
  const clientId = str(f, "client_id", 80);
  const row = {
    resident_id: me.id,
    minutes,
    note: note || null,
    quest_id: str(f, "quest_id") || null,
    work_date: dateOrNull(str(f, "work_date")) ?? todayISO(),
    client_id: clientId ? `${me.id}:${clientId}` : null,
    kind: (str(f, "kind") === "free" ? "free" : await workKindForQuest(str(f, "quest_id") || null)) as "free" | "exchange",
  };
  if (clientId) {
    const { data } = await db().from("work_logs").upsert(row, { onConflict: "client_id", ignoreDuplicates: true }).select("id");
    if (!data?.length) return { ok: `Logged ${hours}h ✔` }; // already recorded by an earlier attempt
  } else {
    await db().from("work_logs").insert(row);
  }
  const free = row.kind === "free";
  await logActivity(me.id, "logged", `${me.name} ${free ? "gave" : "logged"} ${hours}h${free ? " of free work 🏗️" : ""}${note ? ` — ${note}` : ""}`, "/exchange");
  await changed();
  return { ok: free ? `Logged ${hours}h of free work 🏗️ — thank you!` : `Logged ${hours}h ✔` };
}

export async function verifyLog(id: string) {
  const me = await requireMe();
  if (!can(me, "hours")) return;
  const { data: l } = await db().from("work_logs").update({ verified_by: me.id }).eq("id", id).select("resident_id,minutes,kind").maybeSingle();
  if (l && l.resident_id !== me.id)
    notifyLater([l.resident_id], "hours", { title: "✅ Hours approved", body: `${me.name} approved ${fmtHours(l.minutes)} of ${l.kind === "free" ? "free work" : "work exchange"}.`, url: "/exchange", tag: "hours" });
  await changed();
}

export async function deleteLog(id: string) {
  const me = await requireMe();
  const { data: l } = await db().from("work_logs").select("resident_id").eq("id", id).maybeSingle();
  if (!l || (l.resident_id !== me.id && !can(me, "hours"))) return;
  await db().from("work_logs").delete().eq("id", id);
  await changed();
}

export async function giveKudos(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const to_id = str(f, "to_id");
  if (!to_id || to_id === me.id) return { error: "Pick someone else to thank." };
  const note = str(f, "note", 280) || null;
  const { data: to } = await db().from("residents").select("name,handle").eq("id", to_id).maybeSingle();
  if (!to) return { error: "Unknown resident." };
  await db().from("kudos").insert({ from_id: me.id, to_id, note });
  await logActivity(me.id, "kudos", `${me.name} thanked ${to.name}${note ? `: “${note}”` : ""} 💌`, `/residents/${to.handle}`);
  notifyLater([to_id], "kudos", { title: `💌 ${me.name} thanked you`, body: note ?? "Kudos for your work in the house.", url: `/residents/${to.handle}`, tag: "kudos" });
  await changed();
  return { ok: `Kudos sent to ${to.name} 💌` };
}

// ---------------- Profiles & admin ----------------

export async function updateProfile(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const name = str(f, "name", 60);
  if (!name) return { error: "Name required." };
  const patch: Record<string, unknown> = {
    name,
    bio: str(f, "bio", 600) || null,
    practice: str(f, "practice", 80) || null,
    room: str(f, "room", 40) || null,
    avatar_style: oneOf(str(f, "avatar_style"), AVATAR_STYLES, me.avatar_style as (typeof AVATAR_STYLES)[number]),
    avatar_seed: str(f, "avatar_seed", 64) || me.avatar_seed,
    avatar_bg: oneOf(str(f, "avatar_bg"), AVATAR_BGS, me.avatar_bg),
  };
  // Commitments are part of the work-exchange agreement: only the work-exchange manager (or admins) set them.
  if (can(me, "hours")) patch.weekly_commitment_hours = Math.max(0, Math.min(60, num(f, "hours", me.weekly_commitment_hours)));
  const newPin = str(f, "new_pin", 8);
  if (newPin) {
    if (!validPin(newPin)) return { error: "New PIN must be 4–8 digits." };
    patch.pin_hash = await hashPin(newPin);
  }
  const { error } = await db().from("residents").update(patch).eq("id", me.id);
  if (error) return { error: error.message };
  await changed();
  return { ok: "Profile saved ✨" };
}

export async function adminUpdateResident(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const caps = capsOf(me);
  if (!caps.has("people") && !caps.has("hours")) return { error: "Only people with the right house role can change this." };
  const id = str(f, "id");
  const { data: target } = await db().from("residents").select("name,role,titles").eq("id", id).maybeSingle();
  if (!target) return { error: "Unknown resident." };
  const patch: Record<string, unknown> = {};
  // Work-exchange manager (and admins): weekly commitment.
  if (caps.has("hours")) patch.weekly_commitment_hours = Math.max(0, Math.min(60, num(f, "hours", 8)));
  if (caps.has("people")) {
    const role = oneOf(str(f, "role"), ["admin", "steward", "resident"] as const, target.role as "admin" | "steward" | "resident");
    const titles = TITLES.map((t) => t.id).filter((t) => f.get(`title_${t}`) === "on");
    // Only an admin or the owner can hand out admin access or the owner role.
    const top = me.role === "admin" || (me.titles ?? []).includes("owner");
    if (!top) {
      if (role !== target.role && (role === "admin" || target.role === "admin")) return { error: "Only an admin or the owner can change admin access." };
      if (titles.includes("owner") !== (target.titles ?? []).includes("owner")) return { error: "Only an admin or the owner can change who the owner is." };
    }
    if (id === me.id && !capsOf({ role, titles }).has("people")) return { error: "You can't remove your own power to manage people." };
    Object.assign(patch, { role, titles, active: f.get("active") === "on" });
    const resetPin = str(f, "reset_pin", 8);
    if (resetPin) {
      if (!validPin(resetPin)) return { error: "PIN must be 4–8 digits." };
      Object.assign(patch, { pin_hash: await hashPin(resetPin), failed_pins: 0, locked_until: null });
      // A reset PIN usually means a lost or shared phone: its Face ID / fingerprint keys stop working too.
      await db().from("device_keys").delete().eq("resident_id", id);
    }
    const added = titles.filter((t) => !(target.titles ?? []).includes(t));
    if (added.length)
      await logActivity(me.id, "roles", `${target.name} is now ${added.map((t) => TITLES.find((x) => x.id === t)!.label).join(" & ")} ${TITLES.find((x) => x.id === added[0])!.emoji}`);
  }
  const { error } = await db().from("residents").update(patch).eq("id", id);
  if (error) return { error: error.message };
  await changed();
  return { ok: "Updated." };
}

export async function updateSettings(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only admins, the owner or the community leader can change the invite code." };
  const invite = str(f, "invite_code", 40);
  if (invite.length < 4) return { error: "Invite code needs 4+ characters." };
  await db().from("house_settings").update({ house_name: str(f, "house_name", 80) || "Artist House", invite_code: invite }).eq("id", 1);
  await changed();
  return { ok: "House settings saved." };
}

/** House page: name, welcome notice on the hub, house rules on /how. Page manager's job. */
export async function updateHousePage(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (!can(me, "pages")) return { error: "Only the page manager (or an admin) can edit the house page." };
  await db()
    .from("house_settings")
    .update({
      house_name: str(f, "house_name", 80) || "Artist House",
      welcome: str(f, "welcome", 600) || null,
      rules: str(f, "rules", 6000) || null,
      ...(isTimeZone(str(f, "timezone", 64)) ? { timezone: str(f, "timezone", 64) } : {}),
    })
    .eq("id", 1);
  await logActivity(me.id, "page", `${me.name} updated the house page 📝`, "/how");
  await changed();
  return { ok: "House page saved." };
}

// ---------------- Project crew ----------------

/** Lead / maintainers add people or change their role; anyone can join a project as crew or leave it. */
export async function setProjectMember(projectId: string, residentId: string, role: "maintainer" | "crew" | "lead" | "remove") {
  const me = await requireMe();
  const h = await getHouse();
  const p = h.projects.find((x) => x.id === projectId);
  const who = h.residents.find((r) => r.id === residentId);
  if (!p || !who) return { error: "Not found." };
  const runs = canRunProject(me, p, h.projects, h.members);
  const self = residentId === me.id && (role === "crew" || role === "remove");
  if (!runs && !self) return { error: "Only the project's lead or maintainers can do that." };
  if (role === "lead") {
    if (p.lead_id) await db().from("project_members").upsert({ project_id: p.id, resident_id: p.lead_id, role: "maintainer" });
    await db().from("projects").update({ lead_id: residentId }).eq("id", p.id);
    await db().from("project_members").delete().eq("project_id", p.id).eq("resident_id", residentId);
    await logActivity(me.id, "project", `${who.name} now leads “${p.title}” 🧭`, `/projects/${p.id}`);
  } else if (role === "remove") {
    if (p.lead_id === residentId) await db().from("projects").update({ lead_id: null }).eq("id", p.id);
    await db().from("project_members").delete().eq("project_id", p.id).eq("resident_id", residentId);
  } else {
    if (p.lead_id === residentId) await db().from("projects").update({ lead_id: null }).eq("id", p.id);
    await db().from("project_members").upsert({ project_id: p.id, resident_id: residentId, role });
    await logActivity(me.id, "project", `${who.name} joined “${p.title}” as ${role === "maintainer" ? "maintainer 🛠️" : "crew 🔨"}`, `/projects/${p.id}`);
  }
  await changed();
  return { ok: "Saved." };
}

// ---------------- Perks & amenities ----------------

export async function proposePerk(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const title = str(f, "title", 100);
  if (!title) return { error: "What's the perk?" };
  const cost = num(f, "est_cost", -1);
  const { error } = await db().from("perks").insert({
    title,
    description: str(f, "description", 1000) || null,
    emoji: str(f, "emoji", 8) || "✨",
    est_cost: cost >= 0 ? Math.min(cost, 1_000_000) : null,
    created_by: me.id,
  });
  if (error) return { error: error.message };
  await logActivity(me.id, "perk", `${me.name} ${can(me, "perks") ? "offered" : "suggested"} a perk: “${title}” — vote now ✨`, "/perks");
  notifyLater((await getHouse()).active.filter((r) => r.id !== me.id).map((r) => r.id), "perks", {
    title: `🗳️ New perk: ${title}`,
    body: `${me.name} ${can(me, "perks") ? "offered" : "suggested"} it. Tap to vote.`,
    url: "/perks",
    tag: "perks",
  });
  await changed();
  return { ok: "Up for a vote ✨" };
}

export async function votePerk(perkId: string) {
  const me = await requireMe();
  const { data: p } = await db().from("perks").select("status").eq("id", perkId).maybeSingle();
  if (!p || p.status !== "voting") return;
  const { data: mine } = await db().from("perk_votes").select("perk_id").eq("perk_id", perkId).eq("resident_id", me.id).maybeSingle();
  if (mine) await db().from("perk_votes").delete().eq("perk_id", perkId).eq("resident_id", me.id);
  else await db().from("perk_votes").insert({ perk_id: perkId, resident_id: me.id });
  await changed();
}

/**
 * The owner decides. "Bought" turns the perk into an upgrade project: installing it is free work —
 * every active resident is asked for `free_hours_each` hours that don't count toward their exchange.
 */
export async function decidePerk(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (!can(me, "perks")) return { error: "Only the owner or the community leader can decide perks." };
  const id = str(f, "id");
  const decision = oneOf(str(f, "decision"), ["bought", "installed", "declined", "voting"] as const, "voting");
  const { data: p } = await db().from("perks").select("*").eq("id", id).maybeSingle();
  if (!p) return { error: "Perk not found." };
  const patch: Record<string, unknown> = { status: decision, decided_at: new Date().toISOString() };
  if (decision === "bought") {
    const freeEach = Math.max(0, Math.min(100, num(f, "free_hours_each", 2)));
    patch.free_hours_each = freeEach;
    if (!p.project_id) {
      const { data: proj, error } = await db()
        .from("projects")
        .insert({
          title: `Install: ${p.title}`,
          description: `${p.description ?? ""}\n\nThe owner bought this for the house. Setting it up is free work${freeEach ? ` — ${freeEach}h from each resident` : ""}: those hours are thanked and earn XP, but don't count toward work-exchange.`.trim(),
          emoji: p.emoji,
          color: "#ffb13d",
          kind: "upgrade",
          status: "active",
          lead_id: str(f, "lead_id") || me.id,
          created_by: me.id,
        })
        .select("id")
        .single();
      if (error) return { error: error.message };
      patch.project_id = proj.id;
    }
  }
  if (decision === "installed" && p.project_id) await db().from("projects").update({ status: "done" }).eq("id", p.project_id);
  await db().from("perks").update(patch).eq("id", id);
  const verb = { bought: "bought 🎉", installed: "is installed — enjoy! 🥳", declined: "was declined", voting: "is back up for a vote" }[decision];
  await logActivity(me.id, "perk", `Perk “${p.title}” ${verb}`, decision === "bought" && patch.project_id ? `/projects/${patch.project_id}` : "/perks");
  if (decision === "bought" || decision === "installed")
    notifyLater((await getHouse()).active.filter((r) => r.id !== me.id).map((r) => r.id), "perks", {
      title: decision === "bought" ? `🎉 ${p.title} was bought` : `🥳 ${p.title} is installed`,
      body:
        decision === "bought"
          ? Number(patch.free_hours_each) > 0
            ? `Help set it up: ${patch.free_hours_each}h of free work each. It earns XP, not exchange hours.`
            : "Help set it up — free work earns XP."
          : "Enjoy it!",
      url: decision === "bought" && patch.project_id ? `/projects/${patch.project_id}` : "/perks",
      tag: `perk-${id}`,
    });
  await changed();
  return { ok: "Saved." };
}

export async function deletePerk(perkId: string) {
  const me = await requireMe();
  const { data: p } = await db().from("perks").select("created_by,status").eq("id", perkId).maybeSingle();
  if (!p || !(can(me, "perks") || (p.created_by === me.id && p.status === "voting"))) return;
  await db().from("perks").delete().eq("id", perkId);
  await changed();
}

// ---------------- Photo proof ----------------

const PHOTO_TYPES = ["image/jpeg", "image/webp", "image/png"] as const;

export async function addQuestPhoto(f: FormData): Promise<FormState> {
  const me = await requireMe();
  const quest_id = str(f, "quest_id");
  const file = f.get("photo");
  if (!(file instanceof File) || !file.size) return { error: "No photo." };
  if (!PHOTO_TYPES.includes(file.type as (typeof PHOTO_TYPES)[number])) return { error: "Use a JPEG, WebP or PNG photo." };
  if (file.size > 1_100_000) return { error: "That photo is too big — try again (we shrink it on your phone first)." };
  const { data: q } = await db().from("quests").select("title").eq("id", quest_id).maybeSingle();
  if (!q) return { error: "Quest not found." };
  const { count } = await db().from("quest_photos").select("id", { count: "exact", head: true }).eq("quest_id", quest_id);
  if ((count ?? 0) >= 6) return { error: "6 photos per quest max — remove one first." };
  const kind = str(f, "kind") === "before" ? "before" : "after";
  const { error } = await db().from("quest_photos").insert({
    quest_id,
    author_id: me.id,
    kind,
    mime: file.type,
    data: Buffer.from(await file.arrayBuffer()).toString("base64"),
    width: Math.round(num(f, "width", 0)) || null,
    height: Math.round(num(f, "height", 0)) || null,
  });
  if (error) return { error: "Couldn't save the photo. Try again." };
  await logActivity(me.id, "photo", `${me.name} added ${kind === "before" ? "a before" : "an after"} photo to “${q.title}” 📷`, `/quests/${quest_id}`);
  await changed();
  return { ok: "Photo added 📷" };
}

/** Snap-to-quest: post the quest and keep the snapshot as its "before" photo, in one go. */
export async function snapQuest(f: FormData): Promise<FormState & { id?: string }> {
  const me = await requireMe();
  const fields = questFields(f);
  if (!fields.title) return { error: "Give the quest a title." };
  const file = f.get("photo");
  if (!(file instanceof File) || !file.size) return { error: "No photo." };
  if (!PHOTO_TYPES.includes(file.type as (typeof PHOTO_TYPES)[number]) || file.size > 1_100_000) return { error: "That photo can't be used — take another." };
  let assignee_id: string | null = str(f, "assignee_id") || null;
  if (assignee_id === "auto") assignee_id = suggestAssignee(await getHouse())?.r.id ?? null;
  if (assignee_id === "me") assignee_id = me.id;
  const { data, error } = await db().from("quests").insert({ ...fields, assignee_id, created_by: me.id }).select("id").single();
  if (error) return { error: error.message };
  const { error: pe } = await db().from("quest_photos").insert({
    quest_id: data.id,
    author_id: me.id,
    kind: "before",
    mime: file.type,
    data: Buffer.from(await file.arrayBuffer()).toString("base64"),
    width: Math.round(num(f, "width", 0)) || null,
    height: Math.round(num(f, "height", 0)) || null,
  });
  await logActivity(me.id, "created", `${me.name} snapped a quest: “${fields.title}” 📸`, `/quests/${data.id}`);
  if (assignee_id && assignee_id !== me.id) notifyLater([assignee_id], "assigned", { title: `🗡️ ${me.name} gave you a quest`, body: fields.title, url: `/quests/${data.id}`, tag: `quest-${data.id}` });
  await changed();
  return { ok: pe ? `Quest posted (the photo didn't save): ${fields.title}` : `Quest posted: ${fields.title}`, id: data.id };
}

export async function deleteQuestPhoto(photoId: string) {
  const me = await requireMe();
  const { data: ph } = await db().from("quest_photos").select("author_id,quest_id").eq("id", photoId).maybeSingle();
  if (!ph || (ph.author_id !== me.id && !(await canRunQuest(me, ph.quest_id, "quests")))) return;
  await db().from("quest_photos").delete().eq("id", photoId);
  await changed();
}

// ---------------- Notifications ----------------

export async function savePushSub(sub: { kind: "web" | "fcm" | "apns"; endpoint: string; p256dh?: string; auth?: string }) {
  const me = await requireMe();
  const kind = sub.kind === "fcm" || sub.kind === "apns" ? sub.kind : "web";
  const endpoint = String(sub.endpoint ?? "").slice(0, 2048);
  if (kind === "web" && !isPushEndpoint(endpoint)) return { error: "That isn't a browser push address." };
  if (kind === "fcm" && !/^[\w:-]{20,1024}$/.test(endpoint)) return { error: "That isn't an app push token." };
  if (kind === "apns" && !/^[0-9a-fA-F]{32,200}$/.test(endpoint)) return { error: "That isn't an iPhone push token." };
  const row = { resident_id: me.id, kind, endpoint, p256dh: kind === "web" ? String(sub.p256dh ?? "").slice(0, 256) : null, auth: kind === "web" ? String(sub.auth ?? "").slice(0, 256) : null };
  const { error } = await db().from("push_subs").upsert(row, { onConflict: "endpoint" });
  return error ? { error: error.message } : { ok: "On" };
}

export async function removePushSub(endpoint: string) {
  const me = await requireMe();
  await db().from("push_subs").delete().eq("endpoint", String(endpoint).slice(0, 2048)).eq("resident_id", me.id);
}

export async function setNotifyPrefs(topics: string[]) {
  const me = await requireMe();
  const allowed = new Set<string>(TOPICS.map((t) => t.id));
  const list = [...new Set(topics.filter((t) => allowed.has(t)))] as Topic[];
  await db().from("residents").update({ notify: list }).eq("id", me.id);
  revalidatePath(`/residents/${me.handle}`);
}

export async function sendTestPush() {
  const me = await requireMe();
  const r = await sendPush([me.id], "test", { title: "🔔 It works", body: `Hi ${me.name.split(" ")[0]} — the house can reach this device.`, url: `/residents/${me.handle}`, tag: "test" });
  return r.sent ? { ok: `Sent to ${r.sent} device${r.sent === 1 ? "" : "s"}.` } : { error: "No device is signed up yet on this account." };
}

// ---------------- Face ID / fingerprint (device keys) ----------------
// The phone keeps a random 256-bit key in its Keychain/Keystore, locked behind biometrics. We keep only its hash.

const sha256 = (t: string) => createHash("sha256").update(t).digest("hex");

export async function enrollDevice(label: string) {
  const me = await requireMe();
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await db()
    .from("device_keys")
    .insert({ resident_id: me.id, token_hash: sha256(token), label: String(label || "Phone").slice(0, 60) })
    .select("id")
    .single();
  if (error) return { error: error.message };
  // Keep the newest five per person.
  const { data: all } = await db().from("device_keys").select("id").eq("resident_id", me.id).order("created_at", { ascending: false });
  const extra = (all ?? []).slice(5).map((d) => d.id);
  if (extra.length) await db().from("device_keys").delete().in("id", extra);
  return { ok: true as const, id: data.id as string, handle: me.handle, token };
}

export async function unlockWithDevice(handle: string, token: string) {
  if (typeof token !== "string" || token.length < 40 || token.length > 100) return { error: "This phone's unlock key isn't valid any more. Use your PIN." };
  const { data: k } = await db().from("device_keys").select("id,resident_id").eq("token_hash", sha256(token)).maybeSingle();
  if (!k) return { error: "This phone's unlock key was removed. Use your PIN." };
  const { data: r } = await db().from("residents").select("id,handle,active").eq("id", k.resident_id).maybeSingle();
  if (!r || !r.active || r.handle !== handle) return { error: "This phone's unlock key isn't valid any more. Use your PIN." };
  await db().from("device_keys").update({ last_used_at: new Date().toISOString() }).eq("id", k.id);
  await db().from("residents").update({ failed_pins: 0, locked_until: null }).eq("id", r.id);
  await createSession(r.id);
  return { ok: true as const };
}

export async function forgetDevice(id: string) {
  const me = await requireMe();
  await db().from("device_keys").delete().eq("id", id).eq("resident_id", me.id);
  revalidatePath(`/residents/${me.handle}`);
}
