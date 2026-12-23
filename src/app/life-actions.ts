"use server";

import { db } from "@/lib/db";
import { getHouse, getSettings, logActivity } from "@/lib/data";
import { getResidency } from "@/lib/life";
import { requireMe, can } from "@/lib/session";
import { notifyLater } from "@/lib/push";
import { DEFAULT_COMMANDMENTS, spotLabel } from "@/lib/commandments";
import { addDaysISO, todayISO, zoneById, ZONES } from "@/lib/game";
import { changed, isUuid } from "@/lib/form";

type R = { ok?: string; error?: string };
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

// ---------------- 1. Active in your art ----------------

/** Set (or change) my goal for this coming residency night, or — at/after a night — for the next one. */
export async function setGoal(week: string, goal: string): Promise<R> {
  const me = await requireMe();
  const r = await getResidency();
  if (week !== r.night.week && week !== r.nextWeek) return { error: "Goals are for this week's or next week's residency night." };
  const g = clean(goal, 280);
  if (!g) return { error: "Write your goal first." };
  const { error } = await db().from("art_goals").upsert({ resident_id: me.id, week, goal: g, updated_at: new Date().toISOString() }, { onConflict: "resident_id,week" });
  if (error) return { error: "Couldn't save your goal." };
  await logActivity(me.id, "goal", `${me.name} set an art goal: “${g}” 🎨`, "/residency");
  await changed();
  return { ok: "Goal set. Show & tell at residency night ✦" };
}

/** Show & tell: how last week's goal went. */
export async function tellGoal(week: string, outcome: "done" | "partial" | "missed", result: string, link: string): Promise<R> {
  const me = await requireMe();
  const r = await getResidency();
  if (![r.prev, r.night.week].includes(week)) return { error: "That goal is too old to update." };
  if (!["done", "partial", "missed"].includes(outcome)) return { error: "Pick how it went." };
  const l = clean(link, 300);
  const { data, error } = await db()
    .from("art_goals")
    .update({ outcome, result: clean(result, 600) || null, link: l && /^https?:\/\//i.test(l) ? l : l ? `https://${l}` : null, updated_at: new Date().toISOString() })
    .eq("resident_id", me.id)
    .eq("week", week)
    .select("goal")
    .maybeSingle();
  if (error || !data) return { error: "Set a goal first." };
  const verb = outcome === "done" ? "nailed" : outcome === "partial" ? "made progress on" : "is still working on";
  await logActivity(me.id, "show", `${me.name} ${verb} their goal “${data.goal}” ${outcome === "done" ? "🏆" : "🎨"}`, "/residency");
  await changed();
  return { ok: "Shared with the house." };
}

export async function checkIn(): Promise<R> {
  const me = await requireMe();
  const r = await getResidency();
  const start = Date.parse(r.night.startsAt);
  if (Date.now() < start - 30 * 60_000 || Date.now() > Date.parse(r.night.endsAt)) return { error: "Check-in opens 30 minutes before residency night." };
  await db().from("residency_checkins").upsert({ resident_id: me.id, week: r.night.week }, { onConflict: "resident_id,week" });
  await logActivity(me.id, "checkin", `${me.name} checked in to residency night 🎨`, "/residency");
  await changed();
  return { ok: "You're checked in ✦" };
}

// ---------------- 2. Leave no trace ----------------

/** Someone left a trace: turn it into a small reset quest anyone can grab (it's ok to clean even if not yours). */
export async function reportTrace(zone: string, note: string): Promise<R> {
  const me = await requireMe();
  const z = ZONES.find((x) => x.id === zone) ?? zoneById("common");
  const n = clean(note, 300);
  const { data, error } = await db()
    .from("quests")
    .insert({
      title: `Reset the ${z.name.toLowerCase()}`,
      description: `🍃 Leave No Trace — reported by ${me.name}${n ? `: ${n}` : ""}. It's ok to clean even if it's not your trace.`,
      zone: z.id,
      category: "cleaning",
      priority: "normal",
      points: 5,
      est_minutes: 15,
      due_date: todayISO(),
      created_by: me.id,
    })
    .select("id")
    .single();
  if (error) return { error: "Couldn't report it." };
  await logActivity(me.id, "trace", `${me.name} spotted a trace in the ${z.name} 🍃`, `/quests/${data.id}`);
  await changed();
  return { ok: `Posted “Reset the ${z.name.toLowerCase()}” — up for grabs.` };
}

/** Laundry, dryer, oven… a reminder pushed to your phone when it's done. */
export async function setAlarm(label: string, minutes: number): Promise<R & { id?: string; fire_at?: string }> {
  const me = await requireMe();
  const m = Math.round(Number(minutes));
  if (!Number.isFinite(m) || m < 1 || m > 600) return { error: "Pick 1–600 minutes." };
  const { count } = await db().from("alarms").select("id", { count: "exact", head: true }).eq("resident_id", me.id).is("sent_at", null);
  if ((count ?? 0) >= 5) return { error: "You already have 5 alarms running." };
  const fire_at = new Date(Date.now() + m * 60_000).toISOString();
  const { data, error } = await db().from("alarms").insert({ resident_id: me.id, label: clean(label, 80) || "Timer", fire_at }).select("id").single();
  if (error) return { error: "Couldn't set the alarm." };
  await changed();
  return { ok: `⏰ ${clean(label, 80) || "Timer"} in ${m} min. We'll ping your phone.`, id: data.id, fire_at };
}

export async function dismissAlarm(id: string): Promise<R> {
  const me = await requireMe();
  if (!isUuid(id)) return { error: "Not found." };
  await db().from("alarms").delete().eq("id", id).eq("resident_id", me.id);
  await changed();
  return { ok: "Done." };
}

// ---------------- 4. Conflict resolution ----------------

export async function requestMediation(withId: string | null, note: string): Promise<R> {
  const me = await requireMe();
  const h = await getHouse();
  const other = withId && isUuid(withId) ? h.active.find((r) => r.id === withId && r.id !== me.id) : null;
  const { count } = await db().from("mediations").select("id", { count: "exact", head: true }).eq("from_id", me.id).neq("status", "resolved");
  if ((count ?? 0) >= 3) return { error: "You have 3 open requests — the hosts are on it." };
  const hosts = h.active.filter((r) => can(r, "people") && r.id !== me.id && r.id !== other?.id).map((r) => r.id);
  if (other && can(other, "people") && !hosts.length && !can(me, "people"))
    return { error: `${other.name.split(" ")[0]} is the only host, so there's nobody else in the app to send this to. Nothing was saved. Talk to someone you both trust.` };
  const { error } = await db().from("mediations").insert({ from_id: me.id, with_id: other?.id ?? null, note: clean(note, 1000) || null });
  if (error) return { error: "Couldn't send the request." };
  notifyLater(hosts, "join", { title: "🕊️ Someone asked for a mediated conversation", body: `${me.name.split(" ")[0]} would like help${other ? ` with ${other.name.split(" ")[0]}` : ""}. Open to schedule it.`, url: "/how#conflict", tag: "mediation" });
  await changed();
  return { ok: other && can(other, "people") ? `Sent to the hosts privately. ${other.name.split(" ")[0]} can't see it.` : "Sent to the hosts privately. They'll schedule a mediated conversation." };
}

export async function updateMediation(id: string, status: "scheduled" | "resolved", when?: string | null): Promise<R> {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts schedule mediations." };
  if (!isUuid(id)) return { error: "Not found." };
  const t = when ? Date.parse(when) : NaN;
  const { data } = await db()
    .from("mediations")
    .update({ status, handled_by: me.id, updated_at: new Date().toISOString(), ...(Number.isFinite(t) ? { scheduled_for: new Date(t).toISOString() } : {}) })
    .eq("id", id)
    .or(`with_id.is.null,with_id.neq.${me.id}`) // not theirs to run, and to them it doesn't exist
    .select("from_id,with_id,scheduled_for")
    .maybeSingle();
  if (!data) return { error: "Not found." };
  if (status === "scheduled" && data.scheduled_for) {
    const at = new Date(data.scheduled_for).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: (await getSettings())?.timezone ?? "UTC" });
    notifyLater([data.from_id, data.with_id], "house", { title: "🕊️ Mediated conversation scheduled", body: `${at} with ${me.name.split(" ")[0]}`, url: "/how#conflict", tag: `mediation-${id}` });
  }
  await changed();
  return { ok: status === "resolved" ? "Marked resolved 🕊️" : "Scheduled — both people get a ping." };
}

// ---------------- 5. Guests ----------------

export async function addGuest(name: string, arrives: string, leaves: string, note: string): Promise<R> {
  const me = await requireMe();
  const n = clean(name, 80);
  if (!n) return { error: "Who's visiting?" };
  const a = isDate(arrives) ? arrives : todayISO();
  const l = isDate(leaves) && leaves >= a ? leaves : a;
  if (l > addDaysISO(a, 60)) return { error: "Guest stays are up to 60 days. Longer? Talk to the hosts about a residency." };
  const { error } = await db().from("guests").insert({ host_id: me.id, name: n, arrives: a, leaves: l, note: clean(note, 300) || null });
  if (error) return { error: "Couldn't add the guest." };
  await logActivity(me.id, "guest", `${me.name} is hosting ${n} ${a === l ? `on ${a}` : `${a} → ${l}`} 🚪`, "/guests");
  await changed();
  return { ok: `${n} is in the guest book — you're their host.` };
}

export async function removeGuest(id: string): Promise<R> {
  const me = await requireMe();
  if (!isUuid(id)) return { error: "Not found." };
  const { data } = await db().from("guests").select("host_id").eq("id", id).maybeSingle();
  if (!data) return { error: "Not found." };
  if (data.host_id !== me.id && !can(me, "people")) return { error: "Only their host can remove them." };
  await db().from("guests").delete().eq("id", id);
  await changed();
  return { ok: "Removed." };
}

// ---------------- 6. Parking ----------------

export async function park(spot: string, car: string): Promise<R> {
  const me = await requireMe();
  const s = await getSettings();
  const max = s?.driveway_spots ?? 6;
  const ok = spot === "grass" || spot === "street" || (/^d\d{1,2}$/.test(spot) && Number(spot.slice(1)) >= 1 && Number(spot.slice(1)) <= max);
  if (!ok) return { error: "That spot doesn't exist." };
  const { error } = await db().from("parking").upsert({ resident_id: me.id, spot, car: clean(car, 60) || null, updated_at: new Date().toISOString() }, { onConflict: "resident_id" });
  if (error) return { error: error.code === "23505" ? "Someone just took that spot." : "Couldn't park you." };
  await changed();
  return { ok: `Parked: ${spotLabel(spot)}` };
}

export async function unpark(): Promise<R> {
  const me = await requireMe();
  await db().from("parking").delete().eq("resident_id", me.id);
  await changed();
  return { ok: "Spot freed. Drive safe 🚗" };
}

export async function askToMove(residentId: string): Promise<R> {
  const me = await requireMe();
  if (!isUuid(residentId) || residentId === me.id) return { error: "Not found." };
  const { data } = await db().from("parking").select("spot,car").eq("resident_id", residentId).maybeSingle();
  if (!data) return { error: "They're not parked here." };
  notifyLater([residentId], "house", { title: `🚗 ${me.name.split(" ")[0]} needs you to move your car`, body: `${data.car ? `${data.car} · ` : ""}${spotLabel(data.spot)}. Thank you 🖤`, url: "/parking", tag: "parking" });
  return { ok: "Asked them nicely 🖤" };
}

// ---------------- Commandments (page managers) ----------------

export async function saveCommandments(text: string, residency: { dow: number; start: string; end: string }, driveway: number): Promise<R> {
  const me = await requireMe();
  if (!can(me, "pages")) return { error: "Only the page manager (or an admin) can edit the commandments." };
  const s = await getSettings();
  const typed = clean(text, 8000);
  // The untouched original is stored as "none": saving just the residency night never asks everyone to agree again.
  const t = typed.replace(/\r\n/g, "\n") === DEFAULT_COMMANDMENTS.trim() ? "" : typed;
  const changedText = (t || null) !== (s?.commandments ?? null);
  const hhmm = (v: string, d: string) => (/^\d{2}:\d{2}$/.test(v) && Number(v.slice(0, 2)) <= 24 ? v : d);
  await db()
    .from("house_settings")
    .update({
      commandments: t || null,
      ...(changedText ? { commandments_version: (s?.commandments_version ?? 1) + 1 } : {}),
      residency_dow: Math.max(0, Math.min(6, Math.round(residency.dow))),
      residency_start: hhmm(residency.start, "20:00"),
      residency_end: hhmm(residency.end, "24:00"),
      driveway_spots: Math.max(0, Math.min(20, Math.round(driveway))),
    })
    .eq("id", 1);
  if (changedText) {
    // The editor has obviously read them.
    await db().from("residents").update({ rules_version: (s?.commandments_version ?? 1) + 1 }).eq("id", me.id);
    await logActivity(me.id, "page", `${me.name} updated the house commandments 📜 — everyone, have a read`, "/how");
  }
  await changed();
  return { ok: changedText ? "Saved. Everyone will be asked to read and agree again." : "Saved." };
}
