import "server-only";
import { cache } from "react";
import { db } from "./db";
import {
  addDaysISO,
  badgesFor,
  isOverdue,
  levelFor,
  questXp,
  weekStartISO,
  XP_PER_HOUR,
  XP_PER_KUDOS,
  type Activity,
  type Kudos,
  type Project,
  type Quest,
  type Resident,
  type Stats,
  type WorkLog,
} from "./game";

const RESIDENT_COLS =
  "id,name,handle,role,avatar_style,avatar_seed,avatar_bg,bio,practice,room,weekly_commitment_hours,active,created_at";

export const getSettings = cache(async () => {
  const { data } = await db().from("house_settings").select("*").eq("id", 1).maybeSingle();
  return data as { house_name: string; invite_code: string } | null;
});

export const getResidents = cache(async (): Promise<Resident[]> => {
  const { data, error } = await db().from("residents").select(RESIDENT_COLS).order("created_at");
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, weekly_commitment_hours: Number(r.weekly_commitment_hours) })) as Resident[];
});

/** One snapshot of the whole house. Small houses → simple, consistent, cheap. */
export const getHouse = cache(async () => {
  const sb = db();
  const [residents, quests, projects, logs, kudos] = await Promise.all([
    getResidents(),
    sb.from("quests").select("*").order("created_at", { ascending: false }),
    sb.from("projects").select("*").order("created_at", { ascending: false }),
    sb.from("work_logs").select("*").order("work_date", { ascending: false }),
    sb.from("kudos").select("*").order("created_at", { ascending: false }),
  ]);
  for (const r of [quests, projects, logs, kudos]) if (r.error) throw r.error;
  const house = {
    residents,
    active: residents.filter((r) => r.active),
    quests: (quests.data ?? []) as Quest[],
    projects: (projects.data ?? []) as Project[],
    logs: (logs.data ?? []) as WorkLog[],
    kudos: (kudos.data ?? []) as Kudos[],
  };
  return { ...house, stats: computeStats(house) };
});

export type House = Awaited<ReturnType<typeof getHouse>>;

function computeStats(h: { residents: Resident[]; quests: Quest[]; logs: WorkLog[]; kudos: Kudos[] }) {
  const ws = weekStartISO();
  const map = new Map<string, Stats>();
  for (const r of h.residents)
    map.set(r.id, {
      xp: 0,
      questsDone: 0,
      minutesTotal: 0,
      minutesThisWeek: 0,
      kudosReceived: 0,
      kudosGiven: 0,
      byCategory: {},
      openAssigned: 0,
      streakWeeks: 0,
    });

  for (const q of h.quests) {
    if (q.status === "done" && q.completed_by) {
      const s = map.get(q.completed_by);
      if (s) {
        s.questsDone++;
        s.xp += questXp(q);
        s.byCategory[q.category] = (s.byCategory[q.category] ?? 0) + 1;
      }
    } else if (q.status !== "done" && q.assignee_id) {
      const s = map.get(q.assignee_id);
      if (s) s.openAssigned++;
    }
  }

  const weekly = new Map<string, Map<string, number>>(); // resident -> weekStart -> minutes
  for (const l of h.logs) {
    const s = map.get(l.resident_id);
    if (!s) continue;
    s.minutesTotal += l.minutes;
    s.xp += Math.round((l.minutes / 60) * XP_PER_HOUR);
    const w = weekStartISO(new Date(l.work_date + "T00:00:00Z"));
    if (w === ws) s.minutesThisWeek += l.minutes;
    const m = weekly.get(l.resident_id) ?? new Map<string, number>();
    m.set(w, (m.get(w) ?? 0) + l.minutes);
    weekly.set(l.resident_id, m);
  }

  for (const k of h.kudos) {
    const to = map.get(k.to_id);
    if (to) {
      to.kudosReceived++;
      to.xp += XP_PER_KUDOS;
    }
    const from = k.from_id ? map.get(k.from_id) : undefined;
    if (from) from.kudosGiven++;
  }

  for (const r of h.residents) {
    const s = map.get(r.id)!;
    const target = r.weekly_commitment_hours * 60;
    const m = weekly.get(r.id);
    if (!m || target <= 0) continue;
    let streak = (m.get(ws) ?? 0) >= target ? 1 : 0;
    let w = addDaysISO(ws, -7);
    while ((m.get(w) ?? 0) >= target) {
      streak++;
      w = addDaysISO(w, -7);
    }
    s.streakWeeks = streak;
  }
  return map;
}

export function profileOf(h: House, r: Resident) {
  const s = h.stats.get(r.id)!;
  return { stats: s, level: levelFor(s.xp), badges: badgesFor(s, r.weekly_commitment_hours) };
}

/**
 * Fair-rotation suggestion — the whole "algorithm", fully visible:
 * lowest open quest load first, then furthest behind on this week's commitment, then name.
 */
export function suggestAssignee(h: House, excludeId?: string) {
  const ranked = h.active
    .filter((r) => r.id !== excludeId)
    .map((r) => {
      const s = h.stats.get(r.id)!;
      const owed = Math.max(0, r.weekly_commitment_hours * 60 - s.minutesThisWeek);
      return { r, open: s.openAssigned, owed, reason: `${s.openAssigned} open quests · ${Math.round(owed / 60)}h left this week` };
    })
    .sort((a, b) => a.open - b.open || b.owed - a.owed || a.r.name.localeCompare(b.r.name));
  return ranked[0] ?? null;
}

export function houseHealth(h: House) {
  const open = h.quests.filter((q) => q.status !== "done");
  const overdue = open.filter(isOverdue).length;
  const urgent = open.filter((q) => q.priority === "urgent").length;
  const high = open.filter((q) => q.priority === "high").length;
  const health = Math.max(0, Math.min(100, 100 - overdue * 8 - urgent * 10 - high * 3));
  return { health, open: open.length, overdue, urgent, high };
}

export async function getActivity(limit = 30) {
  const { data } = await db().from("activity").select("*").order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as Activity[];
}

export async function logActivity(actorId: string | null, verb: string, summary: string, link?: string) {
  await db().from("activity").insert({ actor_id: actorId, verb, summary, link: link ?? null });
}
