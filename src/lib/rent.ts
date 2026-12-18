// Rent & deposits: pure maths over one ledger. Shared by server and client.

export type EntryKind = "rent" | "fee" | "credit" | "payment" | "deposit_due" | "deposit_paid" | "deposit_refund" | "deposit_kept";
export type Entry = {
  id: string;
  resident_id: string;
  kind: EntryKind;
  amount: number;
  period: string | null;
  on_date: string;
  method: string | null;
  reference: string | null;
  note: string | null;
  auto: "rent" | "late" | null;
  status: "ok" | "pending" | "void";
  created_by: string | null;
  confirmed_by: string | null;
  created_at: string;
};

export const METHODS = [
  { id: "zelle", label: "Zelle" },
  { id: "venmo", label: "Venmo" },
  { id: "cashapp", label: "Cash App" },
  { id: "paypal", label: "PayPal" },
  { id: "cash", label: "Cash" },
  { id: "bank", label: "Bank transfer" },
  { id: "check", label: "Check" },
  { id: "card", label: "Card" },
  { id: "other", label: "Other" },
] as const;
export const methodLabel = (m: string | null) => METHODS.find((x) => x.id === m)?.label ?? (m ? m : "");

export const KIND_LABEL: Record<EntryKind, { label: string; sign: 1 | -1; emoji: string; deposit?: true }> = {
  rent: { label: "Rent", sign: 1, emoji: "🏠" },
  fee: { label: "Fee", sign: 1, emoji: "🧾" },
  credit: { label: "Credit", sign: -1, emoji: "🎁" },
  payment: { label: "Payment", sign: -1, emoji: "💸" },
  deposit_due: { label: "Deposit due", sign: 1, emoji: "🔐", deposit: true },
  deposit_paid: { label: "Deposit paid", sign: -1, emoji: "🔐", deposit: true },
  deposit_refund: { label: "Deposit returned", sign: 1, emoji: "↩️", deposit: true },
  deposit_kept: { label: "Deposit kept", sign: 1, emoji: "🧰", deposit: true },
};

/** Cents-safe sum. */
const sum = (xs: number[]) => Math.round(xs.reduce((s, x) => s + Math.round(x * 100), 0)) / 100;

export function account(entries: Entry[]) {
  const ok = entries.filter((e) => e.status === "ok");
  const of = (...k: EntryKind[]) => sum(ok.filter((e) => k.includes(e.kind)).map((e) => Number(e.amount)));
  const charged = of("rent", "fee");
  const paid = of("payment", "credit");
  const depositDue = of("deposit_due");
  const depositPaid = of("deposit_paid");
  const depositOut = of("deposit_refund", "deposit_kept");
  const pending = entries.filter((e) => e.status === "pending");
  return {
    /** What they owe on rent and fees right now (negative = credit). */
    balance: Math.round((charged - paid) * 100) / 100,
    charged,
    paid,
    depositDue,
    depositHeld: Math.round((depositPaid - depositOut) * 100) / 100,
    depositOwed: Math.max(0, Math.round((depositDue - depositPaid) * 100) / 100),
    pending: sum(pending.map((e) => Number(e.amount))),
    pendingCount: pending.length,
  };
}

// ---------- Months ----------
export const monthOf = (iso: string) => iso.slice(0, 7) + "-01";
export const addMonths = (period: string, n: number) => {
  const d = new Date(period + "T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n, 1);
  return d.toISOString().slice(0, 10);
};
export const daysIn = (period: string) => new Date(Date.UTC(+period.slice(0, 4), +period.slice(5, 7), 0)).getUTCDate();
export const dueDate = (period: string, day: number) => `${period.slice(0, 8)}${String(Math.min(day, daysIn(period))).padStart(2, "0")}`;
export const monthLabel = (period: string) => new Date(period + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
export const dayLabel = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** A month's rent, prorated by day when someone moves in or out partway through it. */
export function rentFor(period: string, monthly: number, moveIn: string | null, moveOut: string | null) {
  const days = daysIn(period);
  const end = `${period.slice(0, 8)}${String(days).padStart(2, "0")}`;
  if (moveIn && moveIn > end) return 0;
  if (moveOut && moveOut < period) return 0;
  const from = moveIn && moveIn > period ? Number(moveIn.slice(8, 10)) : 1;
  const to = moveOut && moveOut < end ? Number(moveOut.slice(8, 10)) : days;
  const n = Math.max(0, to - from + 1);
  return Math.round(((monthly * n) / days) * 100) / 100;
}

/** Due date of the oldest charge that payments haven't covered yet (first in, first paid). */
export function oldestUnpaid(entries: Entry[]) {
  const ok = entries.filter((e) => e.status === "ok");
  let paid = Math.round(ok.filter((e) => e.kind === "payment" || e.kind === "credit").reduce((t, e) => t + e.amount * 100, 0));
  for (const c of ok.filter((e) => e.kind === "rent" || e.kind === "fee").sort((a, b) => a.on_date.localeCompare(b.on_date))) {
    paid -= Math.round(c.amount * 100);
    if (paid < 0) return c.on_date;
  }
  return null;
}

export type RentStatus = "paid" | "credit" | "due" | "late" | "none";
export function statusOf(balance: number, today: string, dueOn: string, grace: number): RentStatus {
  if (balance < 0) return "credit";
  if (balance === 0) return "paid";
  const lateFrom = new Date(dueOn + "T12:00:00Z");
  lateFrom.setUTCDate(lateFrom.getUTCDate() + grace + 1);
  return today >= lateFrom.toISOString().slice(0, 10) ? "late" : "due";
}
export const STATUS_CHIP: Record<RentStatus, { label: string; cls: string }> = {
  paid: { label: "Paid up", cls: "bg-lime/15 text-lime" },
  credit: { label: "In credit", cls: "bg-cyan/15 text-cyan" },
  due: { label: "Due", cls: "bg-amber/15 text-amber" },
  late: { label: "Late", cls: "bg-red/15 text-red" },
  none: { label: "No rent", cls: "bg-text/10 text-muted" },
};

export const money = (n: number) =>
  (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(Math.abs(n)) ? 0 : 2, maximumFractionDigits: 2 });

/** Parse a typed amount like "1,500" or "$700.50". */
export function parseAmount(v: unknown) {
  const n = Number(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 100) / 100 : null;
}
