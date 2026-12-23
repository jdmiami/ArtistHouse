import { SETUP_STEPS, setupIndex } from "@/lib/setup";
import Link from "next/link";
import { Flame, Swords, Trophy, Sparkles } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getActivity, getHouse, getSettings, houseHealth, profileOf, suggestAssignee } from "@/lib/data";
import { rankPerks, upgradeDues } from "@/lib/perks";
import { InstallCard } from "@/components/Install";
import { fmtHours, houseHour, isOverdue, questXp } from "@/lib/game";
import { HouseMap } from "@/components/HouseMap";
import { QuestCard } from "@/components/QuestCard";
import { ActivityFeed } from "@/components/ActivityFeed";
import { Ring, XPBar } from "@/components/Bars";
import { Avatar } from "@/components/Avatar";
import { NewQuestButton } from "@/components/NewQuest";
import { QuickActions } from "@/components/QuickActions";
import { can } from "@/lib/session";
import { getApplicants, getLedger, getPendingRentCount, getUnits } from "@/lib/data";
import { account, money, oldestUnpaid, statusOf } from "@/lib/rent";
import { getGuests, getParking, getResidency } from "@/lib/life";
import { DOW, fmtClock, spotLabel } from "@/lib/commandments";
import { todayISO } from "@/lib/game";

export default async function Hub() {
  const me = await requireMe();
  const host = can(me, "people");
  const treasurer = can(me, "money");
  const [h, activity, settings, residency, guests, parking, applicants, units, myLedger, rentPending] = await Promise.all([
    getHouse(), getActivity(25), getSettings(), getResidency(), getGuests(), getParking(),
    host ? getApplicants() : Promise.resolve([]), host ? getUnits() : Promise.resolve([]),
    getLedger(me.id), treasurer ? getPendingRentCount() : Promise.resolve(0),
  ]);
  const today = todayISO();
  const guestsNow = guests.filter((g) => g.arrives <= today);
  const myCar = parking.find((p) => p.resident_id === me.id);
  const myGoal = residency.goals.find((g) => g.resident_id === me.id && g.week === residency.night.week);
  const nightDay = new Date(residency.night.week + "T12:00:00Z");
  const nightLabel = residency.night.week === today ? `Tonight ${fmtClock((settings?.residency_start ?? "20:00").slice(0, 5))}` : `${DOW[nightDay.getUTCDay()]} ${fmtClock((settings?.residency_start ?? "20:00").slice(0, 5))}`;
  const joining = applicants.filter((a) => a.application?.type !== "applicant");
  const applying = applicants.filter((a) => a.application?.type === "applicant");
  const noSpot = h.active.filter((r) => !r.unit_id).length;
  const notAgreed = h.active.filter((r) => (r.rules_version ?? 0) < (settings?.commandments_version ?? 1)).length;
  const settingUp = me.role === "admin" ? setupIndex(settings?.setup_step) : -1;
  const setupLeft = settingUp < 0 && host && (joining.length > 0 || applying.length > 0 || (units.length > 0 && noSpot > 0) || !settings?.applications_open);
  const myRent = account(myLedger);
  const rentLate = myRent.balance > 0 && statusOf(myRent.balance, today, oldestUnpaid(myLedger) ?? today, settings?.rent_grace_days ?? 5) === "late";
  const { stats, level } = profileOf(h, me);
  const health = houseHealth(h);
  const hour = houseHour();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const byId = (id: string | null) => h.residents.find((r) => r.id === id);
  const proj = (id: string | null) => h.projects.find((p) => p.id === id);

  const open = h.quests.filter((q) => q.status !== "done");
  const mine = open.filter((q) => q.assignee_id === me.id).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const grabs = open.filter((q) => !q.assignee_id).sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const bossTargets = open.filter((q) => q.priority === "urgent" || isOverdue(q));
  const bossHp = bossTargets.reduce((s, q) => s + questXp(q), 0);
  const weekTarget = me.weekly_commitment_hours * 60;
  const houseWeek = h.active.reduce((s, r) => s + h.stats.get(r.id)!.minutesThisWeek, 0);
  const houseTarget = h.active.reduce((s, r) => s + r.weekly_commitment_hours * 60, 0);
  const next = suggestAssignee(h);

  const suggestion = next ? { name: next.r.name, reason: next.reason } : null;
  const voting = rankPerks(h.perks.filter((p) => p.status === "voting"), h.votes);
  const topPerk = voting[0];
  const myVotes = new Set(h.votes.filter((v) => v.resident_id === me.id).map((v) => v.perk_id));
  const unvoted = voting.filter((p) => !myVotes.has(p.id)).length;
  const myDues = h.perks
    .filter((p) => p.status === "bought" && p.free_hours_each > 0)
    .map((p) => ({ p, d: upgradeDues(p, h).find((x) => x.r.id === me.id) }))
    .filter((x) => x.d && !x.d.done);

  // Phones read top-down, so the order is "what's on me" first; desktop keeps the dashboard grid.
  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-3 lg:items-start lg:gap-6">
      <InstallCard />
      {/* Hero */}
      <section className="card tape relative order-1 mt-2 p-4 sm:p-6 lg:order-none lg:col-span-3">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted sm:text-base">{greet},</p>
            <h1 className="riso truncate text-[2rem] sm:text-5xl">
              {me.name.split(" ")[0]} <span className="inline-block -rotate-12 text-pink">✦</span>
            </h1>
            <p className="stamp mt-2 text-[10px] text-lime sm:text-xs">LV {level.level} · {level.title.toUpperCase()}</p>
            <div className="mt-2 max-w-sm"><XPBar progress={level.progress} /></div>
            <p className="mt-1 text-[11px] text-muted sm:text-xs">{stats.xp} XP · {level.toNext} to LV {level.level + 1}</p>
          </div>
          <Ring value={weekTarget ? stats.minutesThisWeek / weekTarget : 1} color="var(--cyan)" size={76} stroke={8}>
            <span className="text-base font-bold">{fmtHours(stats.minutesThisWeek)}</span>
            <span className="text-[9px] text-muted">of {me.weekly_commitment_hours}h</span>
          </Ring>
          <div className="hidden gap-2 text-sm sm:grid">
            <span className="chip"><Trophy size={12} className="text-amber" /> {stats.questsDone} quests</span>
            <span className="chip"><Flame size={12} className="text-pink" /> {stats.streakWeeks} wk streak</span>
            <span className="chip"><Swords size={12} className="text-cyan" /> {mine.length} active</span>
          </div>
        </div>
        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto sm:hidden">
          <span className="chip"><Trophy size={12} className="text-amber" /> {stats.questsDone} done</span>
          <span className="chip"><Flame size={12} className="text-pink" /> {stats.streakWeeks} wk streak</span>
          <span className="chip"><Swords size={12} className="text-cyan" /> {mine.length} active</span>
          <span className="chip">👾 {bossHp} HP</span>
        </div>
      </section>

      <div className="order-2 lg:hidden">
        <QuickActions residents={h.active} projects={h.projects} suggestion={suggestion} />
      </div>

      {/* House life: the commandments, made easy */}
      <section className="order-2 grid grid-cols-3 gap-2 lg:order-none lg:col-span-3 lg:gap-4">
        <Link href="/residency" className="card card-hover p-3 sm:p-4">
          <p className="text-xl" aria-hidden>🎨</p>
          <p className="mt-1 text-xs font-semibold sm:text-sm">{residency.night.live ? "Residency is live" : nightLabel}</p>
          <p className={`text-[11px] sm:text-xs ${myGoal ? "text-muted" : "text-pink"}`}>{myGoal ? (myGoal.outcome ? "Shown ✓" : "Goal set") : "Set your goal"}</p>
        </Link>
        <Link href="/guests" className="card card-hover p-3 sm:p-4">
          <p className="text-xl" aria-hidden>🚪</p>
          <p className="mt-1 text-xs font-semibold sm:text-sm">{guestsNow.length ? `${guestsNow.length} guest${guestsNow.length > 1 ? "s" : ""}` : "No guests"}</p>
          <p className="text-[11px] text-muted sm:text-xs">{guests.length > guestsNow.length ? `${guests.length - guestsNow.length} coming` : "Guest book"}</p>
        </Link>
        <Link href="/parking" className="card card-hover p-3 sm:p-4">
          <p className="text-xl" aria-hidden>🚗</p>
          <p className="mt-1 truncate text-xs font-semibold sm:text-sm">{myCar ? spotLabel(myCar.spot) : "Not parked"}</p>
          <p className="text-[11px] text-muted sm:text-xs">{parking.filter((p) => p.spot.startsWith("d")).length}/{settings?.driveway_spots ?? 6} driveway</p>
        </Link>
      </section>

      {(myRent.balance > 0 || myRent.depositOwed > 0 || rentPending > 0) && (
        <Link href="/rent" className={`card card-hover order-2 flex items-center gap-3 p-4 lg:order-none lg:col-span-3 ${rentLate ? "border-red/50" : "border-amber/40"}`}>
          <span className="text-2xl" aria-hidden>💸</span>
          <span className="min-w-0 flex-1 text-sm">
            {myRent.balance > 0 ? <><b>{money(myRent.balance)}</b> rent {rentLate ? "is late" : "open"}</> : myRent.depositOwed > 0 ? <><b>{money(myRent.depositOwed)}</b> deposit to pay</> : null}
            {(myRent.balance > 0 || myRent.depositOwed > 0) && rentPending > 0 ? " · " : ""}
            {rentPending > 0 ? <>{rentPending} payment{rentPending > 1 ? "s" : ""} to confirm</> : null}
          </span>
          <span className="text-xs font-semibold text-cyan">Rent →</span>
        </Link>
      )}

      {settingUp >= 0 && (
        <Link href="/setup" className="card card-hover tape order-first mt-2 block p-4 lg:col-span-3">
          <p className="pixel text-xs text-pink">Setting up the house · {settingUp + 1} of {SETUP_STEPS.length}</p>
          <p className="marker mt-1 text-xl">Pick up at “{SETUP_STEPS[settingUp].label}”</p>
          <span aria-hidden className="mt-3 flex gap-1">
            {SETUP_STEPS.map((s, k) => <span key={s.id} className={`h-1.5 flex-1 rounded-full ${k < settingUp ? "bg-lime" : "bg-text/10"}`} />)}
          </span>
          <span className="btn btn-primary mt-3 w-full sm:w-auto">Keep going →</span>
        </Link>
      )}

      {setupLeft && (
        <section className="card order-2 border-pink/40 p-4 lg:order-none lg:col-span-3">
          <h2 className="pixel text-xs text-pink">Hosts · setting up the house</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            <li>{joining.length ? "⏳" : "✓"} <Link className="tap-link" href="/residents">{joining.length ? `${joining.length} resident${joining.length > 1 ? "s" : ""} waiting for your OK` : "Everyone who asked is in"}</Link></li>
            {units.length > 0 && <li>{noSpot ? "⏳" : "✓"} <Link className="tap-link" href="/housing">{noSpot ? `${noSpot} without a spot on the housing board` : "Everyone has a spot"}</Link></li>}
            <li>{notAgreed ? "⏳" : "✓"} <Link className="tap-link" href="/how">{notAgreed ? `${notAgreed} still to agree to the commandments` : "Everyone agreed to the commandments"}</Link></li>
            <li>{settings?.applications_open ? "✓" : "○"} <Link className="tap-link" href="/housing">{settings?.applications_open ? (applying.length ? `${applying.length} application${applying.length > 1 ? "s" : ""} to review` : "Applications are open") : "Then open residency applications"}</Link></li>
          </ul>
        </section>
      )}

      {settings?.welcome && (
        <section className="card order-2 border-amber/30 bg-amber/5 p-4 lg:order-none lg:col-span-3">
          <h2 className="pixel mb-1.5 text-xs text-amber">📌 House notice</h2>
          <p className="line-clamp-4 whitespace-pre-line text-sm">{settings.welcome}</p>
          <Link href="/how#house-rules" className="-mb-2 mt-1 inline-block py-2.5 text-xs font-semibold text-cyan">House rules →</Link>
        </section>
      )}

      {(topPerk || myDues.length > 0) && (
        <Link href="/perks" className="card card-hover order-3 block p-4 lg:order-none">
          <div className="flex items-center justify-between">
            <h2 className="pixel text-sm text-amber">Perks</h2>
            {unvoted > 0 && <span className="chip border-pink/40 text-pink">{unvoted} to vote on</span>}
          </div>
          {myDues.map(({ p, d }) => (
            <p key={p.id} className="mt-2 rounded-xl border border-amber/30 bg-amber/10 p-2.5 text-sm">
              🏗️ {p.emoji} <b>{p.title}</b>: you&apos;ve given {fmtHours(d!.given)} of {p.free_hours_each}h free work
            </p>
          ))}
          {topPerk && (
            <p className="mt-2 text-sm text-muted">
              Top vote: <span className="text-text">{topPerk.emoji} {topPerk.title}</span> · {h.votes.filter((v) => v.perk_id === topPerk.id).length} votes
            </p>
          )}
        </Link>
      )}

      {/* Game field */}
      <section className="card order-5 p-3 sm:p-5 lg:order-none lg:col-span-2">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="pixel text-sm">The House</h2>
          <span className="text-xs text-muted">tap a room</span>
        </div>
        <HouseMap quests={h.quests} residents={h.residents} projects={h.projects} meId={me.id} suggestion={suggestion} />
      </section>

      {/* Boss */}
      <section className="card order-4 flex flex-col p-4 sm:p-5 lg:order-none">
        <div className="flex items-center justify-between">
          <h2 className="marker text-xl text-red">Entropy Beast</h2>
          <span className="stamp text-red">{bossHp} HP</span>
        </div>
        <p className="mt-1 text-xs text-muted">Its HP is every urgent or overdue quest. Clear them together to defeat it.</p>
        <div className="mt-3 flex items-center gap-3">
          <span className={`sticker h-14 w-14 text-3xl ${bossHp ? "" : "grayscale"}`}>{bossHp ? "👾" : "💀"}</span>
          <div className="flex-1">
            <div className="h-4 overflow-hidden rounded-[3px] border border-text/70 bg-well">
              <div className="h-full bg-red transition-all" style={{ width: `${Math.min(100, bossHp)}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted">House health {health.health}% · {health.open} open · {health.overdue} overdue</p>
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {bossTargets.slice(0, 3).map((q) => (
            <QuestCard key={q.id} q={q} assignee={byId(q.assignee_id)} project={proj(q.project_id)} meId={me.id} />
          ))}
          {!bossTargets.length && <p className="rounded-xl border border-lime/30 bg-lime/10 p-3 text-sm">Beast defeated. Nothing urgent or overdue. 🎉</p>}
        </div>
      </section>

      {/* Your quests */}
      <section className="order-3 space-y-3 lg:order-none lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="pixel text-sm">Your quests {mine.length > 0 && <span className="text-muted">· {mine.length}</span>}</h2>
          <div className="hidden md:block">
            <NewQuestButton residents={h.active} projects={h.projects} suggestion={suggestion} />
          </div>
        </div>
        {mine.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {mine.map((q) => (
              <QuestCard key={q.id} q={q} assignee={me} project={proj(q.project_id)} meId={me.id} />
            ))}
          </div>
        ) : (
          <p className="card p-4 text-sm text-muted">No quests on you. Grab one from “Up for grabs”.</p>
        )}
      </section>

      {/* House effort */}
      <section className="card order-7 p-4 lg:order-none">
        <h2 className="pixel mb-1 text-sm">House effort this week</h2>
        <p className="mb-3 text-xs text-muted">Together: {fmtHours(houseWeek)} of {fmtHours(houseTarget)}. Alphabetical — this is not a race.</p>
        <XPBar progress={houseTarget ? houseWeek / houseTarget : 0} color="var(--cyan)" />
        <ul className="mt-4 space-y-1">
          {[...h.active].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
            const s = h.stats.get(r.id)!;
            return (
              <li key={r.id}>
                <Link href={`/residents/${r.handle}`} className="-mx-2 flex items-center gap-2.5 rounded-xl px-2 py-1.5 active:bg-text/5">
                  <Avatar r={r} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-xs">
                      <span className="truncate font-semibold">{r.name}</span>
                      <span className="text-muted">{fmtHours(s.minutesThisWeek)}/{r.weekly_commitment_hours}h</span>
                    </div>
                    <XPBar progress={r.weekly_commitment_hours ? s.minutesThisWeek / (r.weekly_commitment_hours * 60) : 1} height={5} color={s.minutesThisWeek >= r.weekly_commitment_hours * 60 ? "var(--lime)" : "var(--violet)"} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Up for grabs */}
      <section className="order-6 space-y-3 lg:order-none lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="pixel text-sm text-amber">Up for grabs {grabs.length > 0 && <span className="text-muted">· {grabs.length}</span>}</h2>
          {grabs.length > 4 && <Link href="/quests?who=open" className="-my-2 py-3 text-xs font-semibold text-cyan">See all →</Link>}
        </div>
        {grabs.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {grabs.slice(0, 8).map((q, i) => (
              <div key={q.id} className={i >= 4 ? "hidden sm:block" : ""}>
                <QuestCard q={q} project={proj(q.project_id)} meId={me.id} />
              </div>
            ))}
          </div>
        ) : (
          <p className="card p-4 text-sm text-muted">Everything is claimed. Legendary.</p>
        )}
      </section>

      {/* House log */}
      <section className="card order-8 p-4 lg:order-none">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="pixel text-sm">House log</h2>
          <span className="chip"><Sparkles size={11} /> chronological</span>
        </div>
        <ActivityFeed items={activity} residents={h.residents} />
      </section>
    </div>
  );
}
