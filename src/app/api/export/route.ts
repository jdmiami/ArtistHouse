import { getMe } from "@/lib/session";
import { getHouse } from "@/lib/data";

// Your data, your spreadsheet. Full ledger, or one week with ?week=YYYY-MM-DD.
export async function GET(req: Request) {
  const me = await getMe();
  if (!me) return new Response("Unauthorized", { status: 401 });
  const week = new URL(req.url).searchParams.get("week");
  const h = await getHouse();
  // Quote every cell; defuse spreadsheet formulas typed into notes (=, +, -, @).
  const esc = (v: unknown) => `"${String(v ?? "").replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
  const rows = h.logs
    .filter((l) => !week || (l.work_date >= week && l.work_date <= new Date(Date.parse(week) + 6 * 864e5).toISOString().slice(0, 10)))
    .map((l) => {
      const r = h.residents.find((x) => x.id === l.resident_id);
      const q = h.quests.find((x) => x.id === l.quest_id);
      const v = h.residents.find((x) => x.id === l.verified_by);
      return [l.work_date, r?.name, r?.handle, (l.minutes / 60).toFixed(2), l.kind === "free" ? "free work" : "exchange", l.note, q?.title, v?.name ?? ""].map(esc).join(",");
    });
  const csv = ["date,resident,handle,hours,type,note,quest,verified_by", ...rows].join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="work-exchange${week ? `-${week}` : ""}.csv"` },
  });
}
