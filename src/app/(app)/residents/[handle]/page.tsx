import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getHouse, getSettings, profileOf } from "@/lib/data";
import { CATEGORIES, fmtHours, questXp, timeAgo } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { Ring, XPBar } from "@/components/Bars";
import { QuestCard } from "@/components/QuestCard";
import { DeleteAccount } from "@/components/DeleteAccount";
import { PushSettings } from "@/components/PushSettings";
import { BiometricDevices } from "@/components/Biometric";
import { db } from "@/lib/db";
import { apnsConfigured, fcmConfigured, TOPICS } from "@/lib/push";
import { AdminResidentForm, EditProfileButton, HouseSettingsForm, KudosForm } from "@/components/ProfileForms";
import { RoleChips } from "@/components/RoleChips";
import { PROJECT_ROLES, can, capsOf, projectRoleOf } from "@/lib/roles";

export default async function ResidentPage({ params }: { params: Promise<{ handle: string }> }) {
  const me = await requireMe();
  const { handle } = await params;
  const h = await getHouse();
  const r = h.residents.find((x) => x.handle === handle);
  if (!r) notFound();
  const isMe = r.id === me.id;
  const { stats, level, badges } = profileOf(h, r);
  const open = h.quests.filter((q) => q.assignee_id === r.id && q.status !== "done");
  const done = h.quests.filter((q) => q.completed_by === r.id && q.status === "done").sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const kudos = h.kudos.filter((k) => k.to_id === r.id);
  const logs = h.logs.filter((l) => l.resident_id === r.id).slice(0, 12);
  const myCaps = capsOf(me);
  const settings = isMe && myCaps.has("people") ? await getSettings() : null;
  const top = me.role === "admin" || me.titles.includes("owner");
  const projectRoles = h.projects
    .filter((p) => p.status !== "done")
    .map((p) => ({ p, role: projectRoleOf(r.id, p, h.members) }))
    .filter((x) => x.role)
    .sort((a, b) => ["lead", "maintainer", "crew"].indexOf(a.role!) - ["lead", "maintainer", "crew"].indexOf(b.role!));
  const maxCat = Math.max(1, ...Object.values(stats.byCategory));
  const target = r.weekly_commitment_hours * 60;

  return (
    <div className="space-y-5">
      <Link href="/residents" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Residents</Link>

      {/* Character sheet */}
      <section className="card relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute inset-x-0 -top-20 h-56 opacity-30 blur-3xl" style={{ background: `radial-gradient(circle at 20% 50%, #${r.avatar_bg}, transparent 60%)` }} />
        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
          <Avatar r={r} size={148} className="animate-float shadow-[0_20px_60px_-20px_#000] max-sm:h-28! max-sm:w-28!" />
          <div className="w-full flex-1">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="text-2xl font-bold sm:text-4xl">{r.name}</h1>
              <RoleChips r={r} />
              {!r.active && <span className="chip text-muted">moved out</span>}
            </div>
            <p className="text-muted">@{r.handle}{r.practice ? ` · ${r.practice}` : ""}{r.room ? ` · ${r.room}` : ""}</p>
            <p className="pixel mt-3 text-sm text-lime glow-lime">LEVEL {level.level} · {level.title.toUpperCase()}</p>
            <div className="mx-auto mt-2 max-w-md sm:mx-0"><XPBar progress={level.progress} /></div>
            <p className="mt-1 text-xs text-muted">{stats.xp} XP · {level.toNext} to next level</p>
            {r.bio && <p className="mt-3 max-w-xl whitespace-pre-wrap text-sm max-sm:mx-auto">{r.bio}</p>}
            {isMe && <div className="mt-4"><EditProfileButton me={me} canSetHours={can(me, "hours")} /></div>}
          </div>
          <div className="flex gap-4 sm:flex-col">
            <Ring value={target ? stats.minutesThisWeek / target : 1} color="var(--cyan)" size={96}>
              <span className="font-bold">{fmtHours(stats.minutesThisWeek)}</span>
              <span className="text-[10px] text-muted">/{r.weekly_commitment_hours}h week</span>
            </Ring>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ["Quests done", stats.questsDone, "🏆"],
            ["Exchange hours", fmtHours(stats.minutesTotal), "⏳"],
            ["Free work", fmtHours(stats.freeMinutesTotal), "🏗️"],
            ["Kudos", stats.kudosReceived, "💖"],
            ["Streak", `${stats.streakWeeks} wk`, "🔥"],
          ].map(([l, v, e]) => (
            <div key={l as string} className="rounded-xl bg-text/5 p-3">
              <p className="label">{e} {l}</p>
              <p className="text-xl font-bold">{v}</p>
            </div>
          ))}
        </div>
      </section>

      {projectRoles.length > 0 && (
        <section className="card p-5">
          <h2 className="pixel mb-3 text-sm">Projects</h2>
          <div className="flex flex-wrap gap-2">
            {projectRoles.map(({ p, role }) => {
              const pr = PROJECT_ROLES.find((x) => x.id === role)!;
              return (
                <Link key={p.id} href={`/projects/${p.id}`} className="chip min-h-9 gap-1.5 px-3 hover:border-lime/50">
                  <span>{p.emoji}</span> <span className="font-semibold">{p.title}</span> <span className="text-muted">· {pr.emoji} {pr.label}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="pixel mb-3 text-sm">Badges · {badges.filter((b) => b.earned).length}/{badges.length}</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {badges.map((b) => (
              <div key={b.id} title={b.desc} className={`rounded-xl border p-2 text-center ${b.earned ? "border-lime/40 bg-lime/10" : "border-line opacity-35 grayscale"}`}>
                <div className="text-2xl">{b.emoji}</div>
                <p className="mt-1 text-[10px] font-semibold leading-tight">{b.name}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="pixel mb-3 text-sm">Skill tree</h2>
          <ul className="space-y-2.5">
            {CATEGORIES.map((c) => (
              <li key={c.id} className="flex items-center gap-3 text-sm">
                <span className="w-28 shrink-0">{c.emoji} {c.label}</span>
                <div className="flex-1"><XPBar progress={(stats.byCategory[c.id] ?? 0) / maxCat} height={8} color="var(--violet)" /></div>
                <span className="w-6 text-right text-muted">{stats.byCategory[c.id] ?? 0}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {!isMe && (
        <section className="card p-5">
          <h2 className="pixel mb-3 text-sm text-pink">Say thanks</h2>
          <KudosForm to={r} />
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="pixel text-sm">Current quests</h2>
          {open.map((q) => <QuestCard key={q.id} q={q} assignee={r} meId={me.id} project={h.projects.find((p) => p.id === q.project_id)} />)}
          {!open.length && <p className="card p-4 text-sm text-muted">Nothing assigned right now.</p>}
          <h2 className="pixel pt-2 text-sm">Kudos wall</h2>
          {kudos.slice(0, 10).map((k) => {
            const from = h.residents.find((x) => x.id === k.from_id);
            return (
              <div key={k.id} className="card flex items-start gap-3 p-3">
                {from && <Avatar r={from} size={28} />}
                <div><p className="text-sm">{k.note ?? "💖"}</p><p className="text-[11px] text-muted">{from?.name} · {timeAgo(k.created_at)}</p></div>
              </div>
            );
          })}
          {!kudos.length && <p className="card p-4 text-sm text-muted">No kudos yet.</p>}
        </section>
        <section className="space-y-3">
          <h2 className="pixel text-sm">Trophy case</h2>
          <div className="card divide-y divide-line">
            {done.slice(0, 12).map((q) => (
              <Link key={q.id} href={`/quests/${q.id}`} className="flex items-center justify-between gap-2 p-3 text-sm hover:bg-text/5">
                <span className="truncate">🏆 {q.title}</span>
                <span className="shrink-0 text-xs text-lime">+{questXp(q)}</span>
              </Link>
            ))}
            {!done.length && <p className="p-4 text-sm text-muted">First trophy is waiting.</p>}
          </div>
          <h2 className="pixel pt-2 text-sm">Recent hours</h2>
          <div className="card divide-y divide-line">
            {logs.map((l) => (
              <div key={l.id} className="flex justify-between gap-2 p-3 text-sm"><span className="truncate">{l.kind === "free" && "🏗️ "}{l.note ?? "Work"}</span><span className="shrink-0 text-muted">{fmtHours(l.minutes)}{l.kind === "free" ? " free" : ""} · {l.work_date}</span></div>
            ))}
            {!logs.length && <p className="p-4 text-sm text-muted">No hours logged yet.</p>}
          </div>
        </section>
      </div>

      {(myCaps.has("people") || myCaps.has("hours")) && (
        <section className="card border-pink/30 p-5">
          <h2 className="pixel mb-3 text-sm text-pink">{myCaps.has("people") ? "Roles & access" : "Work exchange"} · {r.name}</h2>
          <AdminResidentForm r={r} caps={[...myCaps]} top={top} />
          {settings && (
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="label">House settings</h3>
              <HouseSettingsForm name={settings.house_name} invite={settings.invite_code} />
            </div>
          )}
        </section>
      )}
      {isMe && (
        <BiometricDevices
          handle={me.handle}
          devices={(await db().from("device_keys").select("id,label,created_at,last_used_at").eq("resident_id", me.id).order("created_at", { ascending: false })).data ?? []}
        />
      )}
      {isMe && (
        <PushSettings topics={TOPICS} on={me.notify ?? TOPICS.map((t) => t.id)} vapid={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} native={{ ios: apnsConfigured(), android: fcmConfigured() }} />
      )}
      {isMe && <DeleteAccount isAdmin={myCaps.has("people")} alone={!h.residents.some((x) => x.active && x.id !== me.id)} />}
    </div>
  );
}
