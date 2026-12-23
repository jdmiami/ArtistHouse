import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getHouse, profileOf } from "@/lib/data";
import { CATEGORIES, fmtHours, questXp, timeAgo } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { XPBar } from "@/components/Bars";
import { QuestCard } from "@/components/QuestCard";
import { DeleteAccount } from "@/components/DeleteAccount";
import { PushSettings } from "@/components/PushSettings";
import { BiometricDevices } from "@/components/Biometric";
import { db } from "@/lib/db";
import { apnsConfigured, fcmConfigured, TOPICS } from "@/lib/push";
import { AdminResidentForm, EditProfileButton, KudosForm } from "@/components/ProfileForms";
import { RoleChips } from "@/components/RoleChips";
import { BackLink, Stub } from "@/components/Zine";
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
  const top = me.role === "admin" || me.titles.includes("owner");
  const projectRoles = h.projects
    .filter((p) => p.status !== "done")
    .map((p) => ({ p, role: projectRoleOf(r.id, p, h.members) }))
    .filter((x) => x.role)
    .sort((a, b) => ["lead", "maintainer", "crew"].indexOf(a.role!) - ["lead", "maintainer", "crew"].indexOf(b.role!));
  const maxCat = Math.max(1, ...Object.values(stats.byCategory));

  return (
    <div className="space-y-5">
      <BackLink href="/residents">Residents</BackLink>

      {/* Character sheet */}
      <section className="card tape relative mt-2 p-5 sm:p-7">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:gap-8 sm:text-left">
          <div className="polaroid w-40 shrink-0 -rotate-2 !pb-3 sm:w-52"><Avatar r={r} size={400} fill /><p className="pixel mt-2 text-center text-[10px] tracking-[.06em] text-muted">@{r.handle}</p></div>
          <div className="w-full min-w-0 flex-1">
            <h1 className="riso text-[2.4rem] [overflow-wrap:anywhere] sm:text-6xl">{r.name}</h1>
            {(r.practice || r.room) && <p className="mt-1 text-muted">{[r.practice, r.room].filter(Boolean).join(" · ")}</p>}
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 empty:hidden sm:justify-start"><RoleChips r={r} />{!r.active && <span className="chip text-muted">moved out</span>}</div>
            <p className="stamp mt-3 text-lime">Level {level.level} · {level.title}</p>
            <div className="mx-auto mt-3 max-w-md sm:mx-0"><XPBar progress={level.progress} /></div>
            <p className="mt-1 text-xs text-muted">{stats.xp} XP · {level.toNext} to next level</p>
            {r.bio && <p className="mt-3 max-w-xl whitespace-pre-wrap text-sm max-sm:mx-auto">{r.bio}</p>}
            {!isMe && r.active && capsOf(r).size > 0 && <Link href={`/messages/${r.handle}`} className="btn btn-sm mt-4"><Mail size={14} /> Message privately</Link>}
            {isMe && <div className="mt-4"><EditProfileButton me={me} canSetHours={can(me, "hours")} /></div>}
          </div>
        </div>
        <Stub
          className="mt-6 grid-cols-3 sm:grid-cols-6"
          cells={[
            { label: "This week", value: <>{fmtHours(stats.minutesThisWeek)} <span className="text-xs font-normal text-muted">of {r.weekly_commitment_hours}h</span></> },
            { label: "Quests", value: stats.questsDone },
            { label: "Hours", value: fmtHours(stats.minutesTotal) },
            { label: "Free work", value: fmtHours(stats.freeMinutesTotal) },
            { label: "Kudos", value: stats.kudosReceived },
            { label: "Streak", value: `${stats.streakWeeks} wk` },
          ]}
        />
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
          <div className="grid grid-cols-3 gap-x-2 gap-y-4 pt-1 sm:grid-cols-4">
            {badges.map((b) => (
              <div key={b.id} title={b.desc} className="flex flex-col items-center gap-1.5 text-center">
                {b.earned ? <span className="sticker h-14 w-14 text-2xl">{b.emoji}</span> : <span className="grid h-14 w-14 place-items-center rounded-full border-[1.5px] border-dashed border-text/35 text-xl"><span className="opacity-35 grayscale">{b.emoji}</span></span>}
                <p className={`text-[11px] leading-tight ${b.earned ? "font-bold" : "text-muted"}`}>{b.name}</p>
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
          <h2 className="marker riso mb-3 text-2xl">Say thanks</h2>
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
              <div key={k.id} className="cutout flex items-start gap-3 rounded-[4px] p-3 even:rotate-[.8deg]">
                {from && <Avatar r={from} size={28} />}
                <div className="min-w-0"><p className="text-sm [overflow-wrap:anywhere]">{k.note ?? "💖"}</p><p className="text-[11px] text-muted">{from?.name} · {timeAgo(k.created_at)}</p></div>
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
        <section className="card p-5">
          <h2 className="pixel mb-3 text-sm text-pink">{myCaps.has("people") ? "Roles & access" : "Work exchange"} · {r.name}</h2>
          <AdminResidentForm r={r} caps={[...myCaps]} top={top} />
        </section>
      )}
      {isMe && (
        <BiometricDevices
          handle={me.handle}
          devices={(await db().from("device_keys").select("id,label,created_at,last_used_at").eq("resident_id", me.id).order("created_at", { ascending: false })).data ?? []}
        />
      )}
      {isMe && (
        <PushSettings topics={TOPICS.filter((t) => t.id !== "join" || can(me, "people"))} on={me.notify ?? TOPICS.map((t) => t.id)} vapid={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} native={{ ios: apnsConfigured(), android: fcmConfigured() }} />
      )}
      {isMe && <DeleteAccount isAdmin={myCaps.has("people")} alone={!h.residents.some((x) => x.active && x.id !== me.id)} />}
    </div>
  );
}
