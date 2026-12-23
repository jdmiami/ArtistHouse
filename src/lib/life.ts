import "server-only";
import { cache } from "react";
import { db } from "./db";
import { getSettings } from "./data";
import { houseTimeZone, todayISO } from "./game";
import { previousNight, residencyNight } from "./commandments";

export type Goal = { id: string; resident_id: string; week: string; goal: string; outcome: "done" | "partial" | "missed" | null; result: string | null; link: string | null; updated_at: string };
export type Guest = { id: string; host_id: string; name: string; arrives: string; leaves: string; note: string | null; created_at: string };
export type Parked = { resident_id: string; spot: string; car: string | null; updated_at: string };
export type Mediation = { id: string; from_id: string; with_id: string | null; note: string | null; status: "open" | "scheduled" | "resolved"; scheduled_for: string | null; handled_by: string | null; created_at: string };
export type Alarm = { id: string; label: string; fire_at: string };

/** This (or the next) residency night, plus everyone's goals around it. */
export const getResidency = cache(async () => {
  const s = await getSettings();
  const night = residencyNight(s ?? {}, houseTimeZone());
  const prev = previousNight(night.week);
  const nextWeek = residencyNight(s ?? {}, houseTimeZone(), new Date(night.endsAt.getTime() + 60_000)).week;
  const [goals, checkins] = await Promise.all([
    db().from("art_goals").select("id,resident_id,week,goal,outcome,result,link,updated_at").in("week", [prev, night.week, nextWeek]),
    db().from("residency_checkins").select("resident_id,week").eq("week", night.week),
  ]);
  return {
    night: { week: night.week, startsAt: night.startsAt.toISOString(), endsAt: night.endsAt.toISOString(), live: night.live },
    prev,
    nextWeek,
    goals: (goals.data ?? []) as Goal[],
    checkedIn: (checkins.data ?? []).map((c) => c.resident_id as string),
  };
});

export const getGuests = cache(async () => {
  const { data } = await db().from("guests").select("*").gte("leaves", todayISO()).order("arrives").limit(100);
  return (data ?? []) as Guest[];
});

export const getParking = cache(async () => {
  const { data } = await db().from("parking").select("*");
  return (data ?? []) as Parked[];
});

export async function getMediations(meId: string, host: boolean) {
  let q = db().from("mediations").select("*").order("created_at", { ascending: false }).limit(50);
  // A host never sees a request about themselves.
  q = host ? q.or(`with_id.is.null,with_id.neq.${meId}`) : q.eq("from_id", meId);
  const { data } = await q;
  return (data ?? []) as Mediation[];
}

export async function getMyAlarms(meId: string) {
  const { data } = await db().from("alarms").select("id,label,fire_at").eq("resident_id", meId).gte("fire_at", new Date(Date.now() - 30 * 60_000).toISOString()).order("fire_at");
  return (data ?? []) as Alarm[];
}
