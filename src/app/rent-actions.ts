"use server";
import { db } from "@/lib/db";
import { getRentPerson } from "@/lib/data";
import { requireMe, can } from "@/lib/session";
import { notifyLater } from "@/lib/push";
import { changed, isUuid, str, type FormState } from "@/lib/form";
import { todayISO } from "@/lib/game";
import { METHODS, money, monthOf, monthLabel, parseAmount, type EntryKind } from "@/lib/rent";
import { moneyHosts, postRentFor } from "@/lib/rent-server";

// Rent is private: nothing here goes to the house activity feed. Residents see only their own ledger;
// people with the "money" capability (owner, leader, admins, rent keepers) see and change everyone's.

const NO = "Only the owner, the community leader or a rent keeper can do that.";
const okDate = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "2000-01-01" && v <= "2100-12-31" ? v : null);
const okMethod = (v: string) => (METHODS.some((m) => m.id === v) ? v : null);
const HOST_KINDS: EntryKind[] = ["payment", "credit", "rent", "fee", "deposit_due", "deposit_paid", "deposit_refund", "deposit_kept"];

/** Resident: "I paid" — waits for a host to confirm. */
export async function reportPayment(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  const amount = parseAmount(f.get("amount"));
  if (!amount) return { error: "Enter the amount you paid, like 500 or 712.50." };
  const kind = str(f, "kind") === "deposit_paid" ? "deposit_paid" : "payment";
  const on = okDate(str(f, "on_date", 10)) ?? todayISO();
  if (on > todayISO()) return { error: "That date is in the future." };
  const { count } = await db().from("ledger").select("id", { count: "exact", head: true }).eq("resident_id", me.id).eq("status", "pending");
  if ((count ?? 0) >= 5) return { error: "You have 5 payments waiting already — a host will confirm them soon." };
  const { error } = await db().from("ledger").insert({
    resident_id: me.id,
    kind,
    amount,
    on_date: on,
    method: okMethod(str(f, "method")),
    reference: str(f, "reference", 80) || null,
    note: str(f, "note", 200) || null,
    status: "pending",
    created_by: me.id,
  });
  if (error) return { error: "Couldn't save that. Try again." };
  notifyLater(await moneyHosts(), "rent", { title: `💸 ${me.name} says they paid ${money(amount)}`, body: kind === "deposit_paid" ? "Deposit — tap to confirm." : "Tap to confirm when it lands.", url: "/rent#pending", tag: "rent-pending" });
  await changed();
  return { ok: "Sent. It counts as soon as a host confirms it landed." };
}

/** Resident: take back a payment report that hasn't been confirmed yet. */
export async function cancelPending(id: string) {
  const me = await requireMe();
  if (!isUuid(id)) return { error: "Not found." };
  await db().from("ledger").delete().eq("id", id).eq("resident_id", me.id).eq("status", "pending");
  await changed();
  return { ok: "Taken back." };
}

/** Host: write any line in someone's ledger (payment received, credit, extra charge, deposit moves). */
export async function recordEntry(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (!can(me, "money")) return { error: NO };
  const rid = str(f, "resident_id", 40);
  const who = isUuid(rid) ? await getRentPerson(rid) : null;
  if (!who) return { error: "Pick who it's for." };
  const kind = str(f, "kind") as EntryKind;
  if (!HOST_KINDS.includes(kind)) return { error: "Pick what kind of entry it is." };
  const amount = parseAmount(f.get("amount"));
  if (!amount) return { error: "Enter an amount between $0.01 and $100,000." };
  const on = okDate(str(f, "on_date", 10)) ?? todayISO();
  const note = str(f, "note", 200) || null;
  if ((kind === "deposit_kept" || kind === "fee" || kind === "credit") && !note) return { error: "Add a short reason — they'll see it." };
  const period = kind === "rent" ? monthOf(okDate(str(f, "period", 10)) ?? on) : null;
  const { error } = await db().from("ledger").insert({
    resident_id: who.id,
    kind,
    amount,
    on_date: on,
    period,
    method: kind === "payment" || kind === "deposit_paid" || kind === "deposit_refund" ? okMethod(str(f, "method")) : null,
    reference: str(f, "reference", 80) || null,
    note: note ?? (kind === "rent" && period ? `Rent · ${monthLabel(period)}` : null),
    status: "ok",
    created_by: me.id,
    confirmed_by: me.id,
  });
  if (error) return { error: "Couldn't save that. Try again." };
  if (who.id !== me.id) {
    const msg: Partial<Record<EntryKind, string>> = {
      payment: `✅ ${money(amount)} payment recorded`,
      deposit_paid: `🔐 ${money(amount)} deposit received`,
      credit: `🎁 ${money(amount)} credit added`,
      deposit_refund: `↩️ ${money(amount)} of your deposit returned`,
      fee: `🧾 ${money(amount)} charge added`,
      rent: `🏠 ${money(amount)} rent posted`,
      deposit_kept: `🧰 ${money(amount)} kept from your deposit`,
      deposit_due: `🔐 Deposit set: ${money(amount)}`,
    };
    notifyLater([who.id], "rent", { title: msg[kind] ?? "Rent updated", body: note ?? "Tap to see your rent.", url: "/rent", tag: "rent-entry" });
  }
  await changed();
  return { ok: `Saved to ${who.name.split(" ")[0]}'s ledger.` };
}

/** Host: the money landed. */
export async function confirmPayment(id: string) {
  const me = await requireMe();
  if (!can(me, "money")) return { error: NO };
  if (!isUuid(id)) return { error: "Not found." };
  const { data } = await db().from("ledger").update({ status: "ok", confirmed_by: me.id }).eq("id", id).eq("status", "pending").select("resident_id,amount,kind");
  const e = data?.[0];
  if (!e) return { error: "Already handled." };
  notifyLater([e.resident_id], "rent", { title: `✅ ${money(Number(e.amount))} confirmed`, body: e.kind === "deposit_paid" ? "Your deposit is in. Thank you 🖤" : "Thank you 🖤", url: "/rent", tag: "rent-entry" });
  await changed();
  return { ok: "Confirmed." };
}

/** Host: couldn't find it — the resident sees why. */
export async function rejectPayment(id: string, why: string) {
  const me = await requireMe();
  if (!can(me, "money")) return { error: NO };
  if (!isUuid(id)) return { error: "Not found." };
  const reason = why.trim().slice(0, 200) || "Couldn't find this payment";
  const { data } = await db().from("ledger").update({ status: "void", confirmed_by: me.id, note: reason }).eq("id", id).eq("status", "pending").select("resident_id,amount");
  const e = data?.[0];
  if (!e) return { error: "Already handled." };
  notifyLater([e.resident_id], "rent", { title: `❔ ${money(Number(e.amount))} not found yet`, body: reason, url: "/rent", tag: "rent-entry" });
  await changed();
  return { ok: "Marked not received." };
}

/** Host: cross out a mistake. Kept (struck through) so the history stays honest. */
export async function voidEntry(id: string) {
  const me = await requireMe();
  if (!can(me, "money")) return { error: NO };
  if (!isUuid(id)) return { error: "Not found." };
  const { data } = await db().from("ledger").update({ status: "void", confirmed_by: me.id }).eq("id", id).eq("status", "ok").select("id");
  if (!data?.length) return { error: "Already crossed out." };
  await changed();
  return { ok: "Crossed out." };
}

/** Host: post a month's rent for everyone now (skips anyone already charged for it). */
export async function postRent(period: string) {
  const me = await requireMe();
  if (!can(me, "money")) return { error: NO };
  const p = okDate(period);
  if (!p) return { error: "Pick a month." };
  const { posted } = await postRentFor(monthOf(p), me.id);
  for (const x of posted) if (x.id !== me.id) notifyLater([x.id], "rent", { title: `🏠 ${monthLabel(monthOf(p))} rent: ${money(x.amount)}`, body: "Tap to see how to pay.", url: "/rent", tag: `rent-${monthOf(p)}` });
  await changed();
  return { ok: posted.length ? `Posted ${monthLabel(monthOf(p))} rent for ${posted.length} ${posted.length === 1 ? "person" : "people"}.` : "Everyone already has that month's rent." };
}

/** Host: someone's deal — custom monthly rent, move-in and move-out days (for prorating). */
export async function setRentTerms(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (!can(me, "money")) return { error: NO };
  const rid = str(f, "resident_id", 40);
  if (!isUuid(rid)) return { error: "Not found." };
  const raw = str(f, "rent_override", 12);
  const override = raw === "" ? null : Number(raw.replace(/[$,]/g, ""));
  if (override !== null && !(Number.isFinite(override) && override >= 0 && override <= 100000)) return { error: "Monthly rent should be between $0 and $100,000, or blank for the spot's price." };
  const moveIn = okDate(str(f, "move_in", 10));
  const moveOut = okDate(str(f, "move_out", 10));
  if (moveIn && moveOut && moveOut < moveIn) return { error: "Move-out is before move-in." };
  const { error } = await db()
    .from("residents")
    .update({ rent_override: override === null ? null : Math.round(override * 100) / 100, move_in: moveIn, move_out: moveOut })
    .eq("id", rid)
    .eq("status", "member");
  if (error) return { error: "Couldn't save that." };
  await changed();
  return { ok: "Saved." };
}

/** Host: due day, grace, late fee, auto-posting and how to pay. */
export async function saveRentSettings(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (!can(me, "money")) return { error: NO };
  const int = (k: string, lo: number, hi: number, d: number) => {
    const n = Math.round(Number(str(f, k, 6)));
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
  };
  const fee = str(f, "late_fee", 10) === "" ? 0 : parseAmount(f.get("late_fee"));
  if (fee === null) return { error: "Late fee should be $0 or more." };
  const { error } = await db()
    .from("house_settings")
    .update({
      rent_due_day: int("rent_due_day", 1, 28, 1),
      rent_grace_days: int("rent_grace_days", 0, 27, 5),
      late_fee: fee,
      rent_auto: f.get("rent_auto") === "on",
      rent_instructions: str(f, "rent_instructions", 1000) || null,
    })
    .eq("id", 1);
  if (error) return { error: "Couldn't save that." };
  await changed();
  return { ok: "Saved." };
}
