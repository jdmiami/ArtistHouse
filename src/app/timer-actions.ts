"use server";

import { db } from "@/lib/db";
import { logActivity, workKindForQuest } from "@/lib/data";
import { requireMe } from "@/lib/session";
import { fmtHours, todayISO } from "@/lib/game";
import { changed, isUuid, num, str, type FormState } from "@/lib/form";

const MAX_MINUTES = 16 * 60;

/** Start a work timer, optionally on a quest. One per person; it lives on the server so every device sees it. */
export async function startTimer(questId?: string | null, note?: string | null): Promise<FormState> {
  const me = await requireMe();
  const { data: running } = await db().from("work_timers").select("resident_id").eq("resident_id", me.id).maybeSingle();
  if (running) return { error: "A timer is already running — stop it first." };
  const quest_id = questId && isUuid(questId) ? questId : null;
  if (quest_id) {
    const { data: q } = await db().from("quests").select("id").eq("id", quest_id).maybeSingle();
    if (!q) return { error: "Quest not found." };
  }
  const { error } = await db().from("work_timers").insert({ resident_id: me.id, quest_id, note: note ? String(note).slice(0, 300) : null });
  if (error) return { error: "Couldn't start the timer. Try again." };
  await changed();
  return { ok: "Timer running ⏱" };
}

/** Stop and turn the time into a work log. The person can adjust the minutes before saving. */
export async function stopTimer(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const { data: t } = await db().from("work_timers").select("quest_id,note,started_at").eq("resident_id", me.id).maybeSingle();
  if (!t) return { error: "No timer is running." };
  const minutes = Math.round(num(f, "minutes", 0));
  if (minutes < 1 || minutes > MAX_MINUTES) return { error: "Time must be between 1 minute and 16 hours." };
  const note = str(f, "note", 300) || t.note || null;
  let questTitle: string | null = null;
  if (t.quest_id) {
    const { data: q } = await db().from("quests").select("title").eq("id", t.quest_id).maybeSingle();
    questTitle = q?.title ?? null;
  }
  const kind = await workKindForQuest(t.quest_id);
  // Delete first: a double tap can't log the same timer twice.
  const { data: gone } = await db().from("work_timers").delete().eq("resident_id", me.id).select("resident_id");
  if (!gone?.length) return { error: "That timer was already stopped." };
  await db().from("work_logs").insert({
    resident_id: me.id,
    minutes,
    note: note ?? questTitle,
    quest_id: t.quest_id,
    work_date: todayISO(),
    kind,
  });
  const free = kind === "free";
  await logActivity(me.id, "logged", `${me.name} ${free ? "gave" : "logged"} ${fmtHours(minutes)} with the timer ⏱${questTitle ? ` — ${questTitle}` : note ? ` — ${note}` : ""}`, "/exchange");
  await changed();
  return { ok: `Logged ${fmtHours(minutes)} ✔` };
}

export async function discardTimer() {
  const me = await requireMe();
  await db().from("work_timers").delete().eq("resident_id", me.id);
  await changed();
}
