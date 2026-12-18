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

export default async function Hub() {
  const me = await requireMe();
  const [h, activity, settings] = await Promise.all([getHouse(), getActivity(25), getSettings()]);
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
      <section className="card relative order-1 overflow-hidden p-4 sm:p-6 lg:order-none lg:col-span-3">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-pink/20 blur-3xl" />
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted sm:text-base">{greet},</p>
            <h1 className="truncate text-2xl font-bold sm:text-4xl">
              {me.name.split(" ")[0]} <span className="inline-block animate-float">✦</span>
            </h1>
            <p className="pixel mt-1.5 text-[10px] text-lime glow-lime sm:mt-2 sm:text-xs">LV {level.level} · {level.title.toUpperCase()}</p>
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
          <h2 className="pixel text-sm text-red">Entropy Beast</h2>
          <span className="pixel text-xs">{bossHp} HP</span>
        </div>
        <p className="mt-1 text-xs text-muted">Its HP is every urgent or overdue quest. Clear them together to defeat it.</p>
        <div className="mt-3 flex items-center gap-3">
          <span className={`text-4xl ${bossHp ? "animate-float" : "grayscale"}`}>{bossHp ? "👾" : "💀"}</span>
          <div className="flex-1">
            <div className="h-4 overflow-hidden rounded-md border border-red/40 bg-well">
              <div className="h-full bg-gradient-to-r from-red to-pink transition-all" style={{ width: `${Math.min(100, bossHp)}%` }} />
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
