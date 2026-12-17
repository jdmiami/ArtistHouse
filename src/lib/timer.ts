import "server-only";
import { db } from "./db";

export type RunningTimer = { startedAt: string; questId: string | null; questTitle: string | null; note: string | null };

export async function getTimer(residentId: string): Promise<RunningTimer | null> {
  const { data: t } = await db().from("work_timers").select("quest_id,note,started_at").eq("resident_id", residentId).maybeSingle();
  if (!t) return null;
  let questTitle: string | null = null;
  if (t.quest_id) {
    const { data: q } = await db().from("quests").select("title").eq("id", t.quest_id).maybeSingle();
    questTitle = q?.title ?? null;
  }
  return { startedAt: t.started_at, questId: t.quest_id, questTitle, note: t.note };
}
