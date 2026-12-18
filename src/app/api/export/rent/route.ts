import { getMe, can } from "@/lib/session";
import { getRentBook } from "@/lib/data";
import { KIND_LABEL, methodLabel } from "@/lib/rent";

// The whole rent ledger as a spreadsheet — only for people who track money.
export async function GET() {
  const me = await getMe();
  if (!me) return new Response("Unauthorized", { status: 401 });
  if (!can(me, "money")) return new Response("Forbidden", { status: 403 });
  const { entries, people } = await getRentBook();
  // Quote every cell; defuse spreadsheet formulas typed into notes (=, +, -, @).
  const esc = (v: unknown) => `"${String(v ?? "").replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
  const name = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  const rows = [...entries]
    .sort((a, b) => a.on_date.localeCompare(b.on_date) || a.created_at.localeCompare(b.created_at))
    .map((e) => {
      const k = KIND_LABEL[e.kind];
      // Signed: what it does to what they owe (+ charge, − money in). Deposit lines don't touch the rent balance.
      return [e.on_date, name(e.resident_id), k.label, (k.sign * e.amount).toFixed(2), k.deposit ? "deposit" : "rent", e.status, e.period ?? "", methodLabel(e.method), e.reference, e.note, name(e.confirmed_by)].map(esc).join(",");
    });
  const csv = ["date,resident,entry,amount,account,status,month,method,reference,note,confirmed_by", ...rows].join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="rent-ledger.csv"', "Cache-Control": "no-store" },
  });
}
