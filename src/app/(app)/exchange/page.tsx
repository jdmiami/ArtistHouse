import Link from "next/link";
import { BadgeCheck, Download } from "lucide-react";
import { can, requireMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { addDaysISO, fmtHours, weekStartISO } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { XPBar } from "@/components/Bars";
import { LogHoursForm } from "@/components/LogHoursForm";
import { StartTimerButton } from "@/components/WorkTimer";
import { getTimer } from "@/lib/timer";
import { LogRowActions } from "@/components/Buttons";
import { PageHead } from "@/components/Zine";

export default async function ExchangePage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const me = await requireMe();
  const timer = await getTimer(me.id);
  const sp = await searchParams;
  const h = await getHouse();
  const ws = /^\d{4}-\d{2}-\d{2}$/.test(sp.week ?? "") ? weekStartISO(new Date(sp.week + "T00:00:00Z")) : weekStartISO();
  const we = addDaysISO(ws, 6);
  const weekAll = h.logs.filter((l) => l.work_date >= ws && l.work_date <= we);
  // Credited exchange hours drive the commitment; free work (house upgrades) is shown beside it, never mixed in.
  const weekLogs = weekAll.filter((l) => l.kind !== "free");
  const freeMins = (id?: string) => weekAll.filter((l) => l.kind === "free" && (!id || l.resident_id === id)).reduce((s, l) => s + l.minutes, 0);
  const upgradeIds = new Set(h.projects.filter((p) => p.kind === "upgrade" && p.status !== "done").map((p) => p.id));
  const openDues = h.perks.filter((p) => p.status === "bought" && p.free_hours_each > 0);
  const canHours = can(me, "hours");
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(ws, i));
  const people = [...h.active].sort((a, b) => a.name.localeCompare(b.name));
  const total = weekLogs.reduce((s, l) => s + l.minutes, 0);
  const target = people.reduce((s, r) => s + r.weekly_commitment_hours * 60, 0);
  const myQuests = h.quests
    .filter((q) => q.status !== "done" || q.completed_by === me.id)
    .slice(0, 60)
    .map((q) => ({ id: q.id, title: q.title, free: !!q.project_id && upgradeIds.has(q.project_id) }));
  const who = (id: string) => h.residents.find((r) => r.id === id);

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHead
        title="Work exchange"
        sub="Hours given to the house, in exchange for space. Plain ledger, exportable, yours."
        action={<a href={`/api/export?week=${ws}`} className="btn btn-sm" aria-label="Export CSV"><Download size={14} /> CSV</a>}
      />

      {openDues.length > 0 && (
        <Link href="/perks#upgrades" className="card card-hover flex items-center gap-3 p-4">
          <span className="sticker h-11 w-11 text-xl">🏗️</span>
          <span className="min-w-0 flex-1">
            <span className="marker block text-lg leading-tight">Free work for house upgrades</span>
            <span className="block truncate text-xs text-muted">{openDues.map((p) => `${p.emoji} ${p.title}: ${p.free_hours_each}h each`).join(" · ")}</span>
          </span>
          <span className="text-muted">→</span>
        </Link>
      )}

      <section id="log" className="card scroll-mt-4 p-4 md:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="pixel text-sm">Log hours</h2>
          <StartTimerButton running={!!timer} className="btn btn-ghost btn-sm" label="Start a timer" />
        </div>
        <LogHoursForm quests={myQuests} handle={me.handle} />
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b-[1.5px] border-text/80 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-3 sm:justify-start">
            <Link href={`/exchange?week=${addDaysISO(ws, -7)}`} className="btn btn-sm" aria-label="Previous week">←</Link>
            <h2 className="marker riso-teal text-2xl leading-none">Week of {new Date(ws + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</h2>
            <Link href={`/exchange?week=${addDaysISO(ws, 7)}`} className="btn btn-sm" aria-label="Next week">→</Link>
          </div>
          <div className="sm:w-56">
            <XPBar progress={target ? total / target : 0} color="var(--cyan)" />
            <p className="mt-1 text-right text-xs text-muted">The house: {fmtHours(total)} of {fmtHours(target)}{freeMins() > 0 && <span className="text-amber"> · 🏗️ {fmtHours(freeMins())} free</span>}</p>
          </div>
        </div>
        {/* Phones: one card per person, the week as seven dots. */}
        <ul className="divide-y divide-line md:hidden">
          {people.map((r) => {
            const mine = weekLogs.filter((l) => l.resident_id === r.id);
            const sum = mine.reduce((s, l) => s + l.minutes, 0);
            const goal = r.weekly_commitment_hours * 60;
            return (
              <li key={r.id} className={`p-4 ${r.id === me.id ? "bg-lime/5" : ""}`}>
                <div className="flex items-center gap-3">
                  <Link href={`/residents/${r.handle}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                    <Avatar r={r} size={38} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{r.name}</span>
                      <span className="block text-[11px] text-muted">{sum >= goal ? "all done this week" : `${fmtHours(goal - sum)} to go`}{freeMins(r.id) > 0 && <span className="text-amber"> · 🏗️ {fmtHours(freeMins(r.id))} free</span>}</span>
                    </span>
                  </Link>
                  {goal > 0 && sum >= goal && <span className="stamp text-cyan">Met</span>}
                  <span className="text-right">
                    <span className="block text-lg font-bold leading-none">{fmtHours(sum)}</span>
                    <span className="text-[10px] text-muted">of {r.weekly_commitment_hours}h</span>
                  </span>
                </div>
                {/* The punch card: seven ruled boxes, inked in on the days you worked. */}
                <div className="stub mt-3 grid grid-cols-7">
                  {days.map((d) => {
                    const m = mine.filter((l) => l.work_date === d).reduce((s, l) => s + l.minutes, 0);
                    return (
                      <div key={d} className="flex h-12 flex-col items-center justify-center gap-0.5" style={m ? { background: `color-mix(in oklab, var(--cyan) ${Math.min(62, 22 + m / 8)}%, var(--well))` } : undefined}>
                        <span className={`pixel text-[9px] tracking-normal ${m ? "" : "text-muted"}`}>{new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" })}</span>
                        <span className={`text-xs font-bold leading-none ${m ? "" : "text-text/30"}`}>{m ? fmtHours(m) : "·"}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2"><XPBar progress={goal ? sum / goal : 1} height={7} color={sum >= goal ? "var(--cyan)" : "var(--lime)"} /></div>
              </li>
            );
          })}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
                <th className="p-3">Resident</th>
                {days.map((d) => <th key={d} className="p-3 text-center">{new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</th>)}
                <th className="p-3 text-right">Week</th>
                <th className="w-40 p-3">Commitment</th>
              </tr>
            </thead>
            <tbody>
              {people.map((r) => {
                const mine = weekLogs.filter((l) => l.resident_id === r.id);
                const sum = mine.reduce((s, l) => s + l.minutes, 0);
                const goal = r.weekly_commitment_hours * 60;
                return (
                  <tr key={r.id} className={`border-t border-line ${r.id === me.id ? "bg-lime/5" : ""}`}>
                    <td className="p-3"><Link href={`/residents/${r.handle}`} className="flex items-center gap-2"><Avatar r={r} size={26} /> {r.name}</Link></td>
                    {days.map((d) => {
                      const m = mine.filter((l) => l.work_date === d).reduce((s, l) => s + l.minutes, 0);
                      return <td key={d} className="p-3 text-center">{m ? <span className="rounded-md px-1.5 py-0.5" style={{ background: `color-mix(in oklab, var(--cyan) ${Math.min(80, 15 + m / 6)}%, transparent)` }}>{fmtHours(m)}</span> : <span className="text-text/15">·</span>}</td>;
                    })}
                    <td className="p-3 text-right font-bold">{fmtHours(sum)}{freeMins(r.id) > 0 && <span className="block text-[10px] font-normal text-amber">+{fmtHours(freeMins(r.id))} free</span>}</td>
                    <td className="p-3"><XPBar progress={goal ? sum / goal : 1} height={6} color={sum >= goal ? "var(--lime)" : "var(--violet)"} /><p className="mt-1 text-[10px] text-muted">{sum >= goal ? "met ✓" : `${fmtHours(goal - sum)} to go`}</p></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-4 md:p-5">
        <h2 className="pixel mb-3 text-sm">Entries this week</h2>
        <ul className="divide-y divide-line">
          {weekAll.map((l) => {
            const r = who(l.resident_id);
            return (
              <li key={l.id} className="flex items-center gap-3 py-2.5 text-sm">
                {r && <Avatar r={r} size={28} />}
                <span className="min-w-0 flex-1 md:flex md:items-center md:gap-3">
                  <span className="flex items-baseline gap-2 md:w-36 md:shrink-0">
                    <span className="truncate font-semibold">{r?.name.split(" ")[0]}</span>
                    <span className="pixel shrink-0 text-[9.5px] tracking-[.06em] text-muted">{new Date(l.work_date + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</span>
                  </span>
                  <span className="line-clamp-2 text-xs text-muted [overflow-wrap:anywhere] md:flex-1 md:text-sm">{l.kind === "free" && <span className="text-amber">🏗️ free · </span>}{l.note ?? "Work"}</span>
                </span>
                {l.verified_by && <span title={`Verified by ${who(l.verified_by)?.name}`} className="text-cyan"><BadgeCheck size={14} /></span>}
                <span className="w-12 text-right font-bold">{fmtHours(l.minutes)}</span>
                <LogRowActions id={l.id} canVerify={canHours} canDelete={l.resident_id === me.id || canHours} verified={!!l.verified_by} />
              </li>
            );
          })}
          {!weekAll.length && <li className="py-3 text-sm text-muted">No entries this week yet.</li>}
        </ul>
      </section>
    </div>
  );
}
