import Link from "next/link";
import { Flame, Swords, Trophy, Sparkles } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getActivity, getHouse, houseHealth, profileOf, suggestAssignee } from "@/lib/data";
import { fmtHours, isOverdue, questXp } from "@/lib/game";
import { HouseMap } from "@/components/HouseMap";
import { QuestCard } from "@/components/QuestCard";
import { ActivityFeed } from "@/components/ActivityFeed";
import { Ring, XPBar } from "@/components/Bars";
import { Avatar } from "@/components/Avatar";
import { NewQuestButton } from "@/components/NewQuest";

export default async function Hub() {
  const me = await requireMe();
  const [h, activity] = await Promise.all([getHouse(), getActivity(25)]);
  const { stats, level } = profileOf(h, me);
  const health = houseHealth(h);
  const hour = new Date().getUTCHours();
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

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="card relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-pink/20 blur-3xl" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="text-muted">{greet},</p>
            <h1 className="text-3xl font-bold sm:text-4xl">
              {me.name.split(" ")[0]} <span className="inline-block animate-float">✦</span>
            </h1>
            <p className="pixel mt-2 text-xs text-lime glow-lime">LEVEL {level.level} · {level.title.toUpperCase()}</p>
            <div className="mt-2 max-w-sm"><XPBar progress={level.progress} /></div>
            <p className="mt-1 text-xs text-muted">{stats.xp} XP · {level.toNext} XP to level {level.level + 1}</p>
          </div>
          <div className="flex gap-4">
            <Ring value={weekTarget ? stats.minutesThisWeek / weekTarget : 1} color="var(--cyan)">
              <span className="text-lg font-bold">{fmtHours(stats.minutesThisWeek)}</span>
              <span className="text-[10px] text-muted">of {me.weekly_commitment_hours}h</span>
            </Ring>
            <div className="grid grid-cols-1 gap-2 text-sm">
              <span className="chip"><Trophy size={12} className="text-amber" /> {stats.questsDone} quests</span>
              <span className="chip"><Flame size={12} className="text-pink" /> {stats.streakWeeks} wk streak</span>
              <span className="chip"><Swords size={12} className="text-cyan" /> {mine.length} active</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Game field */}
        <section className="card p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="pixel text-sm">The House</h2>
            <span className="text-xs text-muted">tap a room to see its quests</span>
          </div>
          <HouseMap quests={h.quests} residents={h.residents} />
        </section>

        {/* Boss */}
        <section className="card flex flex-col p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="pixel text-sm text-red">Entropy Beast</h2>
            <span className="pixel text-xs">{bossHp} HP</span>
          </div>
          <p className="mt-1 text-xs text-muted">Its HP is every urgent or overdue quest. Clear them together to defeat it.</p>
          <div className="mt-3 flex items-center gap-3">
            <span className={`text-4xl ${bossHp ? "animate-float" : "grayscale"}`}>{bossHp ? "👾" : "💀"}</span>
            <div className="flex-1">
              <div className="h-4 overflow-hidden rounded-md border border-red/40 bg-black/40">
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
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="pixel text-sm">Your quests</h2>
            <NewQuestButton residents={h.active} projects={h.projects} suggestion={next ? { name: next.r.name, reason: next.reason } : null} />
          </div>
          {mine.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {mine.map((q) => (
                <QuestCard key={q.id} q={q} assignee={me} project={proj(q.project_id)} meId={me.id} />
              ))}
            </div>
          ) : (
            <p className="card p-4 text-sm text-muted">No quests on you. Grab one below ↓</p>
          )}

          <h2 className="pixel pt-3 text-sm text-amber">Up for grabs</h2>
          {grabs.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {grabs.slice(0, 8).map((q) => (
                <QuestCard key={q.id} q={q} project={proj(q.project_id)} meId={me.id} />
              ))}
            </div>
          ) : (
            <p className="card p-4 text-sm text-muted">Everything is claimed. Legendary.</p>
          )}
          {grabs.length > 8 && <Link href="/quests" className="btn btn-sm">See all {grabs.length} →</Link>}
        </section>

        <aside className="space-y-6">
          <section className="card p-4">
            <h2 className="pixel mb-1 text-sm">House effort this week</h2>
            <p className="mb-3 text-xs text-muted">Together: {fmtHours(houseWeek)} of {fmtHours(houseTarget)}. Alphabetical — this is not a race.</p>
            <XPBar progress={houseTarget ? houseWeek / houseTarget : 0} color="var(--cyan)" />
            <ul className="mt-4 space-y-2.5">
              {[...h.active].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
                const s = h.stats.get(r.id)!;
                return (
                  <li key={r.id}>
                    <Link href={`/residents/${r.handle}`} className="flex items-center gap-2.5">
                      <Avatar r={r} size={28} />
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

          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="pixel text-sm">House log</h2>
              <span className="chip"><Sparkles size={11} /> chronological</span>
            </div>
            <ActivityFeed items={activity} residents={h.residents} />
          </section>
        </aside>
      </div>
    </div>
  );
}
