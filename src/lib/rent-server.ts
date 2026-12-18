import "server-only";
import { db } from "./db";
import { getRentBook, getSettings, getUnits, type RentPerson } from "./data";
import { sendPush } from "./push";
import { can } from "./roles";
import { houseHour, todayISO } from "./game";
import { account, addMonths, dayLabel, dueDate, money, monthLabel, monthOf, rentFor, type Entry } from "./rent";
import type { Unit } from "./housing";

/** What someone pays a month: their own deal if a host set one, else their spot's price. */
export const monthlyRent = (p: Pick<RentPerson, "rent_override" | "unit_id">, units: Unit[]) =>
  p.rent_override ?? units.find((u) => u.id === p.unit_id)?.price_month ?? 0;

/** Everyone who can track money (owner, leader, admins, rent keepers). */
export async function moneyHosts() {
  const { data } = await db().from("residents").select("id,role,titles").eq("status", "member").eq("active", true);
  return (data ?? []).filter((r) => can(r, "money")).map((r) => r.id as string);
}

/** Post one month's rent for everyone living here. Safe to run twice: the database refuses a second charge. */
export async function postRentFor(period: string, by: string | null) {
  const [s, units, { people }] = await Promise.all([getSettings(), getUnits(), getRentBook()]);
  // Posted by hand after the due day (starting mid-month)? Then it's due today, not already late.
  const today = todayISO();
  const normal = dueDate(period, s?.rent_due_day ?? 1);
  const due = period === monthOf(today) && today > normal ? today : normal;
  const posted: { id: string; amount: number }[] = [];
  for (const p of people) {
    if (!p.active && !(p.move_out && p.move_out >= period)) continue;
    const amount = rentFor(period, monthlyRent(p, units), p.move_in, p.move_out);
    if (amount <= 0) continue;
    const unit = units.find((u) => u.id === p.unit_id);
    const { error } = await db()
      .from("ledger")
      .insert({ resident_id: p.id, kind: "rent", amount, period, on_date: due, auto: "rent", note: `Rent · ${monthLabel(period)}${unit ? ` · ${unit.name}` : ""}`, created_by: by });
    if (!error) posted.push({ id: p.id, amount });
    else if (error.code !== "23505") throw error;
  }
  return { posted, due };
}

/** Claim a once-only job (e.g. "rent:late:2027-01-01"). True for the one caller that wins. */
async function once(key: string) {
  const { error } = await db().from("app_kv").insert({ key, value: new Date().toISOString() });
  return !error;
}

/**
 * The daily rent rhythm, run from the minute cron but acting at most once per step per month,
 * and only in the daytime: post rent on the 1st, a nudge 3 days before it's due, on the day, and when it's late.
 */
export async function rentTick() {
  const s = await getSettings();
  if (!s) return null;
  if (houseHour() < 10) return null;
  const today = todayISO();
  const period = monthOf(today);
  const due = dueDate(period, s.rent_due_day);
  const lateOn = addDaysISO(due, s.rent_grace_days + 1);
  const did: string[] = [];

  // Auto-post only early in the month: a house that starts using this mid-month posts by hand from /rent.
  if (s.rent_auto && today <= due && (await once(`rent:post:${period}`))) {
    const { posted } = await postRentFor(period, null);
    for (const p of posted)
      await sendPush([p.id], "rent", { title: `🏠 ${monthLabel(period)} rent: ${money(p.amount)}`, body: `Due ${dayLabel(due)}. Tap to see how to pay.`, url: "/rent", tag: `rent-${period}` });
    did.push(`posted ${posted.length}`);
  }

  const owing = async () => {
    const { entries, people } = await getRentBook();
    return people
      .filter((p) => p.active)
      .map((p) => ({ p, a: account(entries.filter((e) => e.resident_id === p.id)) }))
      .filter((x) => x.a.balance > 0);
  };

  const soon = addDaysISO(due, -3);
  if (today >= soon && today < due && (await once(`rent:soon:${period}`))) {
    for (const { p, a } of await owing())
      await sendPush([p.id], "rent", { title: `💸 Rent due ${dayLabel(due)}`, body: `${money(a.balance)} to go. Already paid? Tap “I paid” so a host can confirm.`, url: "/rent", tag: `rent-${period}` });
    did.push("soon");
  }
  if (today >= due && today < lateOn && (await once(`rent:due:${period}`))) {
    for (const { p, a } of await owing())
      await sendPush([p.id], "rent", { title: "💸 Rent is due today", body: `${money(a.balance)} open. ${s.rent_grace_days ? `Late after ${dayLabel(addDaysISO(due, s.rent_grace_days))}.` : ""}`.trim(), url: "/rent", tag: `rent-${period}` });
    did.push("due");
  }
  // Late: checked for this month and last (a long grace can spill into the next month), within a week of the day.
  for (const P of [addMonths(period, -1), period]) {
    const lateDay = addDaysISO(dueDate(P, s.rent_due_day), s.rent_grace_days + 1);
    if (today < lateDay || today > addDaysISO(lateDay, 6) || !(await once(`rent:late:${P}`))) continue;
    const late = await owing();
    for (const { p, a } of late) {
      let fee = 0;
      if (s.late_fee > 0) {
        const { error } = await db()
          .from("ledger")
          .insert({ resident_id: p.id, kind: "fee", amount: s.late_fee, period: P, on_date: today, auto: "late", note: `Late fee · ${monthLabel(P)}` });
        if (!error) fee = s.late_fee;
      }
      await sendPush([p.id], "rent", { title: "⏰ Rent is late", body: `${money(a.balance + fee)} open${fee ? ` (incl. ${money(fee)} late fee)` : ""}. Talk to a host if you need a plan — no shame.`, url: "/rent", tag: `rent-${P}` });
    }
    if (late.length) {
      const total = late.reduce((t, x) => t + x.a.balance, 0);
      await sendPush(await moneyHosts(), "rent", { title: `💰 ${late.length} late on rent`, body: `${money(total)} open for ${monthLabel(P)}.`, url: "/rent", tag: `rent-late-${P}` });
    }
    did.push(`late ${late.length}`);
  }
  return did;
}

function addDaysISO(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type { Entry };
