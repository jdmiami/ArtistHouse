"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { broadcastChange, db } from "@/lib/db";
import { getHouse, getSettings, logActivity, suggestAssignee } from "@/lib/data";
import { hashPin, validPin, verifyPin } from "@/lib/pin";
import { canManage, createSession, destroySession, requireMe } from "@/lib/session";
import { completeQuestById } from "@/lib/commands";
import {
  addDaysISO,
  AVATAR_BGS,
  AVATAR_STYLES,
  CATEGORIES,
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
  const { error: e1 } = await sb.from("house_settings").insert({ id: 1, house_name: houseName, invite_code: invite });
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
  if (str(f, "invite_code", 40).toLowerCase() !== settings.invite_code.toLowerCase()) return { error: "That invite code doesn't match. Ask a steward." };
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
  redirect("/");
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

  const { data: others } = await db().from("residents").select("id,role,active,created_at").neq("id", me.id).order("created_at");
  const remaining = (others ?? []).filter((r) => r.active);

  if (!remaining.length) {
    // Last one out: the house itself goes.
    for (const t of ["activity", "kudos", "work_logs", "quest_comments", "quests", "projects"]) await db().from(t).delete().not("id", "is", null);
    await db().from("residents").delete().not("id", "is", null);
    await db().from("house_settings").delete().not("id", "is", null);
  } else {
    if (me.role === "admin" && !remaining.some((r) => r.role === "admin")) {
      const heir = remaining.find((r) => r.role === "steward") ?? remaining[0];
      await db().from("residents").update({ role: "admin" }).eq("id", heir.id);
    }
    await db().from("quest_comments").delete().eq("author_id", me.id);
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
  await changed();
  return { ok: `Quest posted: ${fields.title}` };
}

export async function updateQuest(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const id = str(f, "id");
  const fields = questFields(f);
  if (!fields.title) return { error: "Title required." };
  const assignee_id = str(f, "assignee_id") || null;
  const { error } = await db().from("quests").update({ ...fields, assignee_id: assignee_id === "me" ? me.id : assignee_id }).eq("id", id);
  if (error) return { error: error.message };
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
    await db().from("work_logs").insert({ resident_id: me.id, quest_id: id, minutes: Math.round(Math.min(logMinutes, 960)), note: q?.title ?? null, work_date: todayISO() });
  }
  await changed();
}

export async function verifyQuest(id: string) {
  const me = await requireMe();
  if (!canManage(me)) return;
  await db().from("quests").update({ verified_by: me.id }).eq("id", id);
  await changed();
}

export async function deleteQuest(id: string) {
  const me = await requireMe();
  const { data: q } = await db().from("quests").select("title,created_by").eq("id", id).maybeSingle();
  if (!q || (!canManage(me) && q.created_by !== me.id)) return;
  await db().from("quests").delete().eq("id", id);
  await logActivity(me.id, "deleted", `${me.name} removed quest “${q.title}”`);
  await changed();
  redirect("/quests");
}

export async function addComment(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const quest_id = str(f, "quest_id");
  const body = str(f, "body", 2000);
  if (!body) return { error: "Say something first." };
  await db().from("quest_comments").insert({ quest_id, body, author_id: me.id });
  await changed();
  return { ok: "Posted." };
}

// ---------------- Projects ----------------

export async function createProject(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const title = str(f, "title", 100);
  if (!title) return { error: "Project needs a title." };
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
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await logActivity(me.id, "created", `${me.name} started project “${title}”`, `/projects/${data.id}`);
  await changed();
  redirect(`/projects/${data.id}`);
}

export async function updateProject(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const id = str(f, "id");
  const title = str(f, "title", 100);
  if (!title) return { error: "Title required." };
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
  };
  if (clientId) {
    const { data } = await db().from("work_logs").upsert(row, { onConflict: "client_id", ignoreDuplicates: true }).select("id");
    if (!data?.length) return { ok: `Logged ${hours}h ✔` }; // already recorded by an earlier attempt
  } else {
    await db().from("work_logs").insert(row);
  }
  await logActivity(me.id, "logged", `${me.name} logged ${hours}h${note ? ` — ${note}` : ""}`, "/exchange");
  await changed();
  return { ok: `Logged ${hours}h ✔` };
}

export async function verifyLog(id: string) {
  const me = await requireMe();
  if (!canManage(me)) return;
  await db().from("work_logs").update({ verified_by: me.id }).eq("id", id);
  await changed();
}

export async function deleteLog(id: string) {
  const me = await requireMe();
  const { data: l } = await db().from("work_logs").select("resident_id").eq("id", id).maybeSingle();
  if (!l || (l.resident_id !== me.id && !canManage(me))) return;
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
    weekly_commitment_hours: Math.max(0, Math.min(60, num(f, "hours", me.weekly_commitment_hours))),
  };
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
  if (me.role !== "admin") return { error: "Admins only." };
  const id = str(f, "id");
  const role = oneOf(str(f, "role"), ["admin", "steward", "resident"] as const, "resident");
  if (id === me.id && role !== "admin") return { error: "You can't demote yourself." };
  const patch: Record<string, unknown> = {
    role,
    weekly_commitment_hours: Math.max(0, Math.min(60, num(f, "hours", 8))),
    active: f.get("active") === "on",
  };
  const resetPin = str(f, "reset_pin", 8);
  if (resetPin) {
    if (!validPin(resetPin)) return { error: "PIN must be 4–8 digits." };
    patch.pin_hash = await hashPin(resetPin);
    patch.failed_pins = 0;
    patch.locked_until = null;
  }
  const { error } = await db().from("residents").update(patch).eq("id", id);
  if (error) return { error: error.message };
  await changed();
  return { ok: "Updated." };
}

export async function updateSettings(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "admin") return { error: "Admins only." };
  const invite = str(f, "invite_code", 40);
  if (invite.length < 4) return { error: "Invite code needs 4+ characters." };
  await db().from("house_settings").update({ house_name: str(f, "house_name", 80) || "Artist House", invite_code: invite }).eq("id", 1);
  await changed();
  return { ok: "House settings saved." };
}
