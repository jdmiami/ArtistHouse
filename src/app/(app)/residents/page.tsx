import { RoleChips } from "@/components/RoleChips";
import Link from "next/link";
import { requireMe, can } from "@/lib/session";
import { InviteQR } from "@/components/InviteQR";
import { getApplicants, getHouse, getSettings, getUnits, profileOf } from "@/lib/data";
import { Applications } from "@/components/Applications";
import { occupancy } from "@/lib/housing";
import { todayISO } from "@/lib/game";
import { fmtHours } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { XPBar } from "@/components/Bars";

export default async function ResidentsPage() {
  const me = await requireMe();
  const host = can(me, "people");
  const [h, applicants, units, settings] = await Promise.all([getHouse(), host ? getApplicants() : Promise.resolve([]), getUnits(), getSettings()]);
  const people = [...h.active].sort((a, b) => a.name.localeCompare(b.name));
  const spots = occupancy(units, h.residents, todayISO()).map(({ unit, free, living }) => ({ unit, free, living: living.map((l) => ({ id: l.id })) }));
  return (
    <div className="space-y-4 md:space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Residents</h1>
          <p className="text-xs text-muted md:text-sm">Everyone in the house, A→Z. Levels show experience, not worth.</p>
        </div>
        {host && <InviteQR />}
      </div>
      {host && <Applications people={applicants} spots={spots} open={!!settings?.applications_open} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {people.map((r) => {
          const { level, stats, badges } = profileOf(h, r);
          const earned = badges.filter((b) => b.earned);
          return (
            <Link key={r.id} href={`/residents/${r.handle}`} className="card card-hover group relative overflow-hidden p-4 text-center">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-40 blur-2xl" style={{ background: `#${r.avatar_bg}` }} />
              <Avatar r={r} size={96} className="relative mx-auto transition group-hover:scale-105 group-hover:-rotate-3" />
              <p className="mt-3 font-bold">{r.name}</p>
              <p className="truncate text-xs text-muted">{r.practice ?? "Resident"}{r.room ? ` · ${r.room}` : ""}</p>
              <p className="pixel mt-2 text-[10px] text-lime">LV {level.level} {level.title}</p>
              <div className="mt-1.5"><XPBar progress={level.progress} height={5} /></div>
              <div className="mt-3 flex justify-center gap-1 text-base">{earned.slice(0, 5).map((b) => <span key={b.id} title={b.name}>{b.emoji}</span>)}</div>
              <p className="mt-2 text-[11px] text-muted">{stats.questsDone} quests · {fmtHours(stats.minutesTotal)} total</p>
              <RoleChips r={r} compact className="absolute right-2 top-2 max-w-[60%] justify-end" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
