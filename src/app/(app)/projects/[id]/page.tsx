import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/session";
import { getHouse, suggestAssignee } from "@/lib/data";
import { fmtHours, questXp, relDue } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { QuestBoard } from "@/components/QuestBoard";
import { NewQuestButton } from "@/components/NewQuest";
import { ProjectButton } from "@/components/ProjectForm";
import { ProjectCrew } from "@/components/ProjectCrew";
import { XPBar } from "@/components/Bars";
import { canRunProject } from "@/lib/roles";
import { projectTree, upgradeDues } from "@/lib/perks";
import { BackLink, InkBlock, plural } from "@/components/Zine";
import { printOf } from "@/lib/theme";

const lead0 = (h: Awaited<ReturnType<typeof getHouse>>, id: string | null) => h.residents.find((r) => r.id === id);

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMe();
  const { id } = await params;
  const h = await getHouse();
  const p = h.projects.find((x) => x.id === id);
  if (!p) notFound();
  const qs = h.quests.filter((q) => q.project_id === p.id);
  const tree = projectTree(p.id, h.projects);
  const treeQs = h.quests.filter((q) => q.project_id && tree.has(q.project_id));
  const done = qs.filter((q) => q.status === "done");
  const treeDone = treeQs.filter((q) => q.status === "done").length;
  const parent = h.projects.find((x) => x.id === p.parent_id);
  const subs = h.projects.filter((x) => x.parent_id === p.id).sort((a, b) => a.title.localeCompare(b.title));
  const runs = canRunProject(me, p, h.projects, h.members);
  const crewRows = [
    ...(lead0(h, p.lead_id) ? [{ r: lead0(h, p.lead_id)!, role: "lead" as const }] : []),
    ...h.members
      .filter((m) => m.project_id === p.id && m.resident_id !== p.lead_id)
      .map((m) => ({ r: h.residents.find((r) => r.id === m.resident_id)!, role: m.role }))
      .filter((x) => x.r)
      .sort((a, b) => (a.role === b.role ? a.r.name.localeCompare(b.r.name) : a.role === "maintainer" ? -1 : 1)),
  ];
  const perk = h.perks.find((x) => x.project_id === p.id);
  const dues = perk ? upgradeDues(perk, h) : [];
  const lead = h.residents.find((r) => r.id === p.lead_id);
  const minutes = h.logs.filter((l) => treeQs.some((q) => q.id === l.quest_id)).reduce((s, l) => s + l.minutes, 0);
  const contrib = new Map<string, number>();
  for (const q of done) if (q.completed_by) contrib.set(q.completed_by, (contrib.get(q.completed_by) ?? 0) + questXp(q));
  const next = suggestAssignee(h);
  return (
    <div className="space-y-5">
      <BackLink href={parent ? `/projects/${parent.id}` : "/projects"}>{parent ? `${parent.emoji} ${parent.title}` : "Projects"}</BackLink>
      <section className="card overflow-hidden">
        <InkBlock color={p.color} className="flex items-center gap-4 border-b-[1.5px] border-text p-5">
          <span className="sticker h-20 w-20 text-4xl sm:h-24 sm:w-24 sm:text-5xl">{p.emoji}</span>
          <div className="ml-auto text-right">
            <p className="marker text-5xl leading-none sm:text-6xl">{treeQs.length ? Math.round((treeDone / treeQs.length) * 100) : 0}%</p>
            <p className="mt-1 text-sm font-semibold">{treeQs.length ? `${treeDone} of ${plural(treeQs.length, "quest")} done` : "No quests yet"}</p>
          </div>
        </InkBlock>
        <div className="p-5">
          {p.kind === "upgrade" && <p className="stamp mb-3 text-amber">House upgrade · free work</p>}
          <h1 className="riso text-[2.1rem] sm:text-5xl">{p.title}</h1>
          {p.description && <p className="mt-2 max-w-2xl whitespace-pre-wrap text-muted">{p.description}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            {lead && <Link href={`/residents/${lead.handle}`} className="chip"><Avatar r={lead} size={20} /> Led by {lead.name}</Link>}
            {p.due_date && <span className="chip">Due {relDue(p.due_date)}</span>}
            {minutes > 0 && <span className="chip">{fmtHours(minutes)} logged</span>}
            {runs && <ProjectButton project={p} residents={h.active} />}
          </div>
        {contrib.size > 0 && (
          <div className="tear mt-5 flex flex-wrap gap-2 pt-4">
            <span className="label mr-2 self-center">Crew</span>
            {[...contrib.entries()].map(([rid, xp]) => {
              const r = h.residents.find((x) => x.id === rid);
              return r ? <span key={rid} className="chip"><Avatar r={r} size={18} /> {r.name.split(" ")[0]} · {xp} XP</span> : null;
            })}
          </div>
        )}
        </div>
      </section>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <ProjectCrew projectId={p.id} rows={crewRows} everyone={h.active} meId={me.id} runs={runs} />
        <section className="card p-5" aria-label="Sub-projects">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="pixel text-sm">Sub-projects · {subs.length}</h2>
            {runs && <ProjectButton residents={h.active} parent={p} />}
          </div>
          <ul className="space-y-2">
            {subs.map((sp) => {
              const sq = h.quests.filter((q) => q.project_id && projectTree(sp.id, h.projects).has(q.project_id));
              const sd = sq.filter((q) => q.status === "done").length;
              const sl = h.residents.find((r) => r.id === sp.lead_id);
              return (
                <li key={sp.id}>
                  <Link href={`/projects/${sp.id}`} className="tile flex items-center gap-3 p-3 active:translate-y-px">
                    <span className="text-2xl">{sp.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="marker block truncate text-lg leading-tight">{sp.title}</span>
                      <span className="block text-xs text-muted">{sl ? `🧭 ${sl.name.split(" ")[0]} · ` : ""}{sq.length ? `${sd} of ${plural(sq.length, "quest")} done` : "No quests yet"}</span>
                      <span className="mt-1.5 block"><XPBar progress={sq.length ? sd / sq.length : 0} height={6} color={printOf(sp.color)} /></span>
                    </span>
                  </Link>
                </li>
              );
            })}
            {!subs.length && <li className="text-sm text-muted">{runs ? "Split big work into sub-projects, each with its own lead." : "No sub-projects."}</li>}
          </ul>
        </section>
      </div>

      {perk && perk.free_hours_each > 0 && (
        <section className="card p-5" aria-label="Free work">
          <h2 className="pixel mb-1 text-sm text-amber">🏗️ Free work · {perk.free_hours_each}h each</h2>
          <p className="mb-3 text-xs text-muted">The owner bought {perk.title} for the house. Setting it up is free work — log hours on these quests; they earn XP but don&apos;t count toward work-exchange.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {dues.map((d) => (
              <li key={d.r.id} className="flex items-center gap-2.5">
                <Avatar r={d.r} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between text-xs"><span className="truncate">{d.r.name}</span><span className={d.done ? "text-lime" : "text-muted"}>{fmtHours(d.given)} / {perk.free_hours_each}h{d.done ? " ✓" : ""}</span></span>
                  <XPBar progress={d.goal ? d.given / d.goal : 0} height={5} color={d.done ? "var(--lime)" : "var(--amber)"} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex items-center justify-between">
        <h2 className="pixel text-sm">Project quests</h2>
        <NewQuestButton residents={h.active} projects={h.projects} defaults={{ project_id: p.id, category: "project" }} suggestion={next ? { name: next.r.name, reason: next.reason } : null} label="Add quest" />
      </div>
      <QuestBoard quests={qs} residents={h.residents} projects={h.projects} meId={me.id} />
    </div>
  );
}
