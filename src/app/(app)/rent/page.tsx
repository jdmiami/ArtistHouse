import { requireMe, can } from "@/lib/session";
import { getLedger, getRentBook, getRentPerson, getSettings, getUnits } from "@/lib/data";
import { monthlyRent } from "@/lib/rent-server";
import { todayISO } from "@/lib/game";
import { account, addMonths, dueDate, monthOf, oldestUnpaid, rentFor, statusOf, type Entry, type RentStatus } from "@/lib/rent";
import { HostRent, MyRent } from "@/components/Rent";

export const metadata = { title: "Rent" };

export default async function RentPage() {
  const me = await requireMe();
  const [settings, units, mine, myTerms] = await Promise.all([getSettings(), getUnits(), getLedger(me.id), getRentPerson(me.id)]);
  const today = todayISO();
  const period = monthOf(today);
  const dueDay = settings?.rent_due_day ?? 1;
  const grace = settings?.rent_grace_days ?? 5;
  const due = dueDate(period, dueDay);
  // Next due date: this month's if it hasn't passed, else next month's.
  const nextDue = today <= due ? due : dueDate(addMonths(period, 1), dueDay);
  const statusFor = (entries: Entry[], monthly: number): RentStatus => {
    const a = account(entries);
    if (!monthly && !entries.length) return "none";
    // Late counts from the due date of the oldest charge still unpaid.
    return statusOf(a.balance, today, oldestUnpaid(entries) ?? due, grace);
  };
  const myMonthly = myTerms ? monthlyRent(myTerms, units) : 0;
  const myUnit = units.find((u) => u.id === me.unit_id);

  const host = can(me, "money");
  let book: Parameters<typeof HostRent>[0] | null = null;
  if (host) {
    const { entries, people } = await getRentBook();
    const rows = people
      .filter((p) => p.active || entries.some((e) => e.resident_id === p.id))
      .map((p) => {
        const es = entries.filter((e) => e.resident_id === p.id);
        const monthly = monthlyRent(p, units);
        return { p, unit: units.find((u) => u.id === p.unit_id)?.name ?? p.room ?? null, monthly, acct: account(es), status: statusFor(es, monthly), entries: es };
      });
    const ok = entries.filter((e) => e.status === "ok");
    book = {
      period,
      today,
      rows,
      pending: entries.filter((e) => e.status === "pending").map((e) => ({ ...e, who: people.find((p) => p.id === e.resident_id)?.name ?? "Someone" })),
      totals: {
        expected: ok.filter((e) => e.kind === "rent" && e.period === period).reduce((t, e) => t + e.amount, 0),
        collected: ok.filter((e) => e.kind === "payment" && monthOf(e.on_date) === period).reduce((t, e) => t + e.amount, 0),
        outstanding: rows.reduce((t, r) => t + Math.max(0, r.acct.balance), 0),
        deposits: rows.reduce((t, r) => t + r.acct.depositHeld, 0),
      },
      posted: rows.filter((r) => r.entries.some((e) => e.kind === "rent" && e.period === period && e.status !== "void")).length,
      // Only people who live here some of this month owe it (not someone moving in next month).
      billable: rows.filter((r) => r.p.active && rentFor(period, r.monthly, r.p.move_in, r.p.move_out) > 0).length,
      settings: { rent_due_day: dueDay, rent_grace_days: grace, late_fee: settings?.late_fee ?? 0, rent_auto: settings?.rent_auto ?? true, rent_instructions: settings?.rent_instructions ?? "" },
    };
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header>
        <h1 className="text-2xl font-bold md:text-3xl">Rent</h1>
        <p className="text-xs text-muted md:text-sm">Private — you see only your own. {host ? "You can see the whole house's book as a rent keeper." : "Hosts who track rent can see it too."}</p>
      </header>
      <MyRent
        entries={mine}
        acct={account(mine)}
        status={statusFor(mine, myMonthly)}
        monthly={myMonthly}
        unit={myUnit?.name ?? me.room ?? null}
        nextDue={nextDue}
        instructions={settings?.rent_instructions ?? null}
      />
      {book && <HostRent {...book} />}
    </div>
  );
}
