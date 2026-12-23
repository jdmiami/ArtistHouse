import { RoleChips } from "@/components/RoleChips";
import Link from "next/link";
import { requireMe, can } from "@/lib/session";
import { InviteQR } from "@/components/InviteQR";
import { getApplicants, getDeclined, getHouse, getSettings, getUnits, profileOf } from "@/lib/data";
import { Applications } from "@/components/Applications";
import { DECLINED_DAYS, occupancy } from "@/lib/housing";
import { todayISO } from "@/lib/game";
import { fmtHours } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { XPBar } from "@/components/Bars";
import { PageHead, plural } from "@/components/Zine";

export default async function ResidentsPage() {
  const me = await requireMe();
  const host = can(me, "people");
  const [h, applicants, declinedRows, units, settings] = await Promise.all([getHouse(), host ? getApplicants() : Promise.resolve([]), host ? getDeclined() : Promise.resolve([]), getUnits(), getSettings()]);
  const people = [...h.active].sort((a, b) => a.name.localeCompare(b.name));
  const spots = occupancy(units, h.residents, todayISO()).map(({ unit, free, living }) => ({ unit, free, living: living.map((l) => ({ id: l.id })) }));
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: settings?.timezone ?? "UTC" });
  const declined = declinedRows.map((d) => ({ id: d.id, name: d.name, practice: d.practice, on: day(Date.parse(d.decided_at)), goes: day(Date.parse(d.decided_at) + DECLINED_DAYS * 86_400_000) }));
  return (
    <div className="space-y-4 md:space-y-5">
      <PageHead title="Residents" sub="Everyone in the house, A→Z. Levels show experience, not worth." action={host && <InviteQR />} />
      {host && <Applications people={applicants} declined={declined} spots={spots} open={!!settings?.applications_open} />}
      <div className="tilt grid grid-cols-2 gap-3.5 pt-1 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4">
        {people.map((r) => {
          const { level, stats, badges } = profileOf(h, r);
          const earned = badges.filter((b) => b.earned);
          return (
            <Link key={r.id} href={`/residents/${r.handle}`} className="polaroid card-hover relative flex flex-col text-center">
              <Avatar r={r} size={320} fill />
              <RoleChips r={r} compact className="absolute -right-1.5 -top-1.5 max-w-[80%] rotate-3 justify-end [&>.chip]:!bg-panel" />
              <p className="marker mt-2.5 text-xl leading-tight [overflow-wrap:anywhere]">{r.name}</p>
              <p className="line-clamp-2 text-xs text-muted">{[r.practice ?? "Resident", r.room].filter(Boolean).join(" · ")}</p>
              <div className="mt-auto pt-2.5">
                <p className="pixel mb-1 text-[9.5px] tracking-[.06em] text-lime">LV {level.level} {level.title}</p>
                <XPBar progress={level.progress} height={6} />
                {earned.length > 0 && <div className="mt-2 flex justify-center gap-1 text-base">{earned.slice(0, 5).map((b) => <span key={b.id} title={b.name}>{b.emoji}</span>)}</div>}
                <p className="mt-1.5 text-[11px] text-muted">{plural(stats.questsDone, "quest")} · {fmtHours(stats.minutesTotal)}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
