import Link from "next/link";
import { inkOf } from "@/lib/theme";
import { notFound } from "next/navigation";
import { getChat } from "@/lib/chat";
import { ChatThread } from "@/components/ChatThread";
import { getTimer } from "@/lib/timer";
import { StartTimerButton } from "@/components/WorkTimer";
import { ArrowLeft, BadgeCheck, CalendarClock, Clock, Repeat } from "lucide-react";
import { can, requireMe } from "@/lib/session";
import { canRunProject } from "@/lib/roles";
import { projectTree } from "@/lib/perks";
import { QuestPhotos } from "@/components/QuestPhotos";
import { getHouse } from "@/lib/data";
import { categoryById, fmtHours, isOverdue, priorityById, questXp, RECURRENCES, relDue, STATUSES, timeAgo, zoneById } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { QuestActions } from "@/components/QuestActions";
import { DeleteQuestButton, EditQuestButton, VerifyQuestButton } from "@/components/Buttons";

export default async function QuestPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMe();
  const { id } = await params;
  const h = await getHouse();
  const q = h.quests.find((x) => x.id === id);
  if (!q) notFound();
  const [chat, timer] = await Promise.all([getChat(id, 200), getTimer(me.id)]);
  const who = (rid: string | null) => h.residents.find((r) => r.id === rid);
  const assignee = who(q.assignee_id);
  const project = h.projects.find((p) => p.id === q.project_id);
  const logs = h.logs.filter((l) => l.quest_id === id);
  const pr = priorityById(q.priority);
  const z = zoneById(q.zone);
  const status = STATUSES.find((s) => s.id === q.status)!;
  const runs = can(me, "quests") || (!!project && canRunProject(me, project, h.projects, h.members));
  const canEdit = runs || q.created_by === me.id || q.assignee_id === me.id;
  const upgrade = h.projects.filter((p) => p.kind === "upgrade").some((u) => !!q.project_id && projectTree(u.id, h.projects).has(q.project_id));
  const photos = h.photos.filter((p) => p.quest_id === q.id);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/quests" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Quest board</Link>
      <article className="card relative overflow-hidden p-5 sm:p-7" style={{ borderTop: `3px solid ${pr.color}` }}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip">{status.emoji} {status.label}</span>
          <span className="chip" style={{ color: inkOf(pr.color) }}>{pr.label}</span>
          <span className="chip">{categoryById(q.category).emoji} {categoryById(q.category).label}</span>
          <Link href={`/quests?zone=${z.id}`} className="chip">{z.emoji} {z.name}</Link>
          {upgrade && <span className="chip border-amber/40 text-amber" title="House upgrade: hours here are free work, not counted toward work-exchange">🏗️ Free work</span>}
          {q.verified_by && <span className="chip text-cyan"><BadgeCheck size={12} /> verified by {who(q.verified_by)?.name}</span>}
        </div>
        <h1 className={`mt-3 text-2xl font-bold sm:text-3xl ${q.status === "done" ? "line-through opacity-70" : ""}`}>{q.title}</h1>
        {q.description && <p className="mt-3 whitespace-pre-wrap text-muted">{q.description}</p>}

        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-xl bg-text/5 p-3"><dt className="label">Reward</dt><dd className="pixel text-lime">+{questXp(q)} XP</dd></div>
          <div className="rounded-xl bg-text/5 p-3"><dt className="label">Estimate</dt><dd className="flex items-center gap-1"><Clock size={13} /> {fmtHours(q.est_minutes)}</dd></div>
          <div className="rounded-xl bg-text/5 p-3"><dt className="label">Due</dt><dd className={`flex items-center gap-1 ${isOverdue(q) ? "text-red" : ""}`}><CalendarClock size={13} /> {q.due_date ? relDue(q.due_date) : "—"}</dd></div>
          <div className="rounded-xl bg-text/5 p-3"><dt className="label">Repeats</dt><dd className="flex items-center gap-1"><Repeat size={13} /> {RECURRENCES.find((r) => r.id === q.recurrence)?.label}</dd></div>
        </dl>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex items-center gap-3 text-sm">
            {assignee ? (
              <Link href={`/residents/${assignee.handle}`} className="flex items-center gap-2"><Avatar r={assignee} size={32} /> <span><span className="text-muted">On it:</span> {assignee.name}</span></Link>
            ) : <span className="text-amber">Up for grabs</span>}
            {project && <Link href={`/projects/${project.id}`} className="chip" style={{ color: inkOf(project.color) }}>{project.emoji} {project.title}</Link>}
          </div>
          <div className="flex flex-wrap gap-2">
            <QuestActions id={q.id} mine={q.assignee_id === me.id} assigned={!!q.assignee_id} status={q.status} estMinutes={q.est_minutes} />
            {q.status !== "done" && <StartTimerButton questId={q.id} running={!!timer} />}
            {canEdit && <EditQuestButton quest={q} residents={h.active} projects={h.projects} />}
            {runs && q.status === "done" && !q.verified_by && <VerifyQuestButton id={q.id} />}
            {(runs || q.created_by === me.id) && <DeleteQuestButton id={q.id} />}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          Posted by {who(q.created_by)?.name ?? "someone"} {timeAgo(q.created_at)}
          {q.completed_at && ` · completed by ${who(q.completed_by)?.name ?? "?"} ${timeAgo(q.completed_at)}`}
        </p>
      </article>

      <QuestPhotos questId={q.id} photos={photos} meId={me.id} canModerate={runs} authorName={Object.fromEntries(h.residents.map((r) => [r.id, r.name]))} />

      {logs.length > 0 && (
        <section className="card p-5">
          <h2 className="pixel mb-3 text-sm">Time logged · {fmtHours(logs.reduce((s, l) => s + l.minutes, 0))}</h2>
          <ul className="space-y-2 text-sm">
            {logs.map((l) => (
              <li key={l.id} className="flex items-center gap-2">{who(l.resident_id) && <Avatar r={who(l.resident_id)!} size={22} />} {who(l.resident_id)?.name} · {fmtHours(l.minutes)}{l.kind === "free" && <span className="text-amber"> free</span>} · <span className="text-muted">{l.work_date}</span></li>
            ))}
          </ul>
        </section>
      )}

      <section id="chat" className="card scroll-mt-4 p-4 md:p-5">
        <h2 className="pixel mb-3 text-sm">Quest chat</h2>
        <ChatThread
          questId={q.id}
          meId={me.id}
          people={h.active.map(({ id, name, handle, avatar_style, avatar_seed, avatar_bg }) => ({ id, name, handle, avatar_style, avatar_seed, avatar_bg }))}
          initial={chat}
          canModerate={can(me, "people")}
        />
      </section>
    </div>
  );
}
