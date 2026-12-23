import "server-only";
import { cache } from "react";
import { db } from "./db";
import type { Member } from "./roles";
import type { Application, Unit } from "./housing";
import type { Entry } from "./rent";
import { HOUSE_NAME } from "./brand";
import {
  addDaysISO,
  badgesFor,
  isOverdue,
  levelFor,
  questXp,
  setHouseTimeZone,
  weekStartISO,
  XP_PER_HOUR,
  XP_PER_KUDOS,
  type Activity,
  type Kudos,
  type Perk,
  type PerkVote,
  type Project,
  type QuestPhoto,
  type Quest,
  type Resident,
  type Stats,
  type WorkLog,
} from "./game";

const RESIDENT_COLS =
  "id,name,handle,role,avatar_style,avatar_seed,avatar_bg,bio,practice,room,weekly_commitment_hours,active,created_at,titles,unit_id,rules_version";

export type Settings = {
  house_name: string;
  invite_code: string;
  welcome: string | null;
  rules: string | null;
  invite_version?: number;
  timezone?: string;
  commandments: string | null;
  commandments_version: number;
  applications_open: boolean;
  residency_dow: number;
  residency_start: string;
  residency_end: string;
  driveway_spots: number;
  last_residency_ping: string | null;
  rent_due_day: number;
  rent_grace_days: number;
  late_fee: number;
  rent_auto: boolean;
  rent_instructions: string | null;
  /** The walkthrough step the founding host is on; null once finished. */
  setup_step?: string | null;
};
export const getSettings = cache(async () => {
  const { data } = await db().from("house_settings").select("*").eq("id", 1).maybeSingle();
  setHouseTimeZone(data?.timezone);
  // The house is always "The Artist House" — one name everywhere, not editable.
  return data ? ({ ...data, house_name: HOUSE_NAME, late_fee: Number(data.late_fee ?? 0) } as Settings) : null;
});

export const getResidents = cache(async (): Promise<Resident[]> => {
  // Only people who live (or lived) here — not those still asking to move in.
  const { data, error } = await db().from("residents").select(RESIDENT_COLS).eq("status", "member").order("created_at");
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, titles: r.titles ?? [], weekly_commitment_hours: Number(r.weekly_commitment_hours) })) as Resident[];
});

/** One snapshot of the whole house. Small houses → simple, consistent, cheap. */
export const getHouse = cache(async () => {
  await getSettings(); // sets the house clock before any week/overdue maths below
  const sb = db();
  const [residents, quests, projects, logs, kudos, members, perks, votes, photos] = await Promise.all([
    getResidents(),
    sb.from("quests").select("*").order("created_at", { ascending: false }),
    sb.from("projects").select("*").order("created_at", { ascending: false }),
    sb.from("work_logs").select("*").order("work_date", { ascending: false }),
    sb.from("kudos").select("*").order("created_at", { ascending: false }),
    sb.from("project_members").select("project_id,resident_id,role"),
    sb.from("perks").select("*").order("created_at", { ascending: false }),
    sb.from("perk_votes").select("perk_id,resident_id,created_at"),
    // Photo metadata only — the image bytes are served by /api/photo/[id].
    sb.from("quest_photos").select("id,quest_id,author_id,kind,width,height,created_at").order("created_at"),
  ]);
  for (const r of [quests, projects, logs, kudos, members, perks, votes, photos]) if (r.error) throw r.error;
  const house = {
    residents,
    active: residents.filter((r) => r.active),
    quests: (quests.data ?? []) as Quest[],
    projects: (projects.data ?? []) as Project[],
    logs: ((logs.data ?? []) as WorkLog[]).map((l) => ({ ...l, kind: l.kind ?? "exchange" })),
    kudos: (kudos.data ?? []) as Kudos[],
    members: (members.data ?? []) as Member[],
    perks: ((perks.data ?? []) as Perk[]).map((p) => ({ ...p, est_cost: p.est_cost == null ? null : Number(p.est_cost), free_hours_each: Number(p.free_hours_each) })),
    votes: (votes.data ?? []) as PerkVote[],
    photos: (photos.data ?? []) as QuestPhoto[],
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
      freeMinutesTotal: 0,
      freeMinutesThisWeek: 0,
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
    s.xp += Math.round((l.minutes / 60) * XP_PER_HOUR);
    const w = weekStartISO(new Date(l.work_date + "T00:00:00Z"));
    if (l.kind === "free") {
      // Free work (house upgrades) earns XP but never counts toward the work-exchange commitment.
      s.freeMinutesTotal += l.minutes;
      if (w === ws) s.freeMinutesThisWeek += l.minutes;
      continue;
    }
    s.minutesTotal += l.minutes;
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

/** Hours on a quest inside an upgrade project (or any project under one) are free work, not credited exchange hours. */
export async function workKindForQuest(questId: string | null | undefined): Promise<"exchange" | "free"> {
  if (!questId) return "exchange";
  const sb = db();
  const { data: q } = await sb.from("quests").select("project_id").eq("id", questId).maybeSingle();
  let pid: string | null = q?.project_id ?? null;
  for (let i = 0; pid && i < 8; i++) {
    const { data: p } = await sb.from("projects").select("kind,parent_id").eq("id", pid).maybeSingle();
    if (!p) break;
    if (p.kind === "upgrade") return "free";
    pid = p.parent_id;
  }
  return "exchange";
}

export type { Application };

export const getUnits = cache(async (): Promise<Unit[]> => {
  const { data } = await db().from("units").select("*").order("sort").order("name");
  return ((data ?? []) as Unit[]).map((u) => ({ ...u, price_month: Number(u.price_month), deposit: u.deposit == null ? null : Number(u.deposit) }));
});

export type Applicant = {
  id: string;
  name: string;
  handle: string;
  practice: string | null;
  avatar_style: string;
  avatar_seed: string;
  avatar_bg: string;
  weekly_commitment_hours: number;
  room: string | null;
  unit_id: string | null;
  application: Application | null;
  applied_at: string | null;
};

/** People asking to move in, oldest first — for hosts. */
export async function getApplicants(): Promise<Applicant[]> {
  const { data } = await db()
    .from("residents")
    .select("id,name,handle,practice,avatar_style,avatar_seed,avatar_bg,weekly_commitment_hours,room,unit_id,application,applied_at")
    .eq("status", "pending")
    .order("applied_at");
  return ((data ?? []) as Applicant[]).map((a) => ({ ...a, weekly_commitment_hours: Number(a.weekly_commitment_hours) }));
}

export type Declined = { id: string; name: string; practice: string | null; decided_at: string };
/** Declined applications still on file. Only what a host needs to recognise and delete them. */
export async function getDeclined(): Promise<Declined[]> {
  const { data } = await db().from("residents").select("id,name,practice,decided_at").eq("status", "declined").order("decided_at", { ascending: false });
  return (data ?? []) as Declined[];
}

// ---------- Rent ----------
export type RentPerson = { id: string; name: string; handle: string; avatar_style: string; avatar_seed: string; avatar_bg: string; unit_id: string | null; room: string | null; active: boolean; rent_override: number | null; move_in: string | null; move_out: string | null };

const num2 = (e: Entry) => ({ ...e, amount: Number(e.amount) });

/** One person's ledger, newest first. */
export async function getLedger(residentId: string): Promise<Entry[]> {
  const { data, error } = await db().from("ledger").select("*").eq("resident_id", residentId).order("on_date", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Entry[]).map(num2);
}

/** Everyone's ledger + who pays rent — only for people who can track money. */
export async function getRentBook() {
  const sb = db();
  const [l, p] = await Promise.all([
    sb.from("ledger").select("*").order("on_date", { ascending: false }).order("created_at", { ascending: false }),
    sb.from("residents").select("id,name,handle,avatar_style,avatar_seed,avatar_bg,unit_id,room,active,rent_override,move_in,move_out").eq("status", "member").order("name"),
  ]);
  if (l.error) throw l.error;
  if (p.error) throw p.error;
  return {
    entries: ((l.data ?? []) as Entry[]).map(num2),
    people: ((p.data ?? []) as RentPerson[]).map((r) => ({ ...r, rent_override: r.rent_override == null ? null : Number(r.rent_override) })),
  };
}

export async function getRentPerson(id: string): Promise<RentPerson | null> {
  const { data } = await db().from("residents").select("id,name,handle,avatar_style,avatar_seed,avatar_bg,unit_id,room,active,rent_override,move_in,move_out").eq("id", id).maybeSingle();
  return data ? ({ ...data, rent_override: data.rent_override == null ? null : Number(data.rent_override) } as RentPerson) : null;
}

/** Payments residents reported that no host has confirmed yet. */
export async function getPendingRentCount() {
  const { count } = await db().from("ledger").select("id", { count: "exact", head: true }).eq("status", "pending");
  return count ?? 0;
}
