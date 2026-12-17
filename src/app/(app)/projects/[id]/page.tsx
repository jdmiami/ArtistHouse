import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getHouse, suggestAssignee } from "@/lib/data";
import { fmtHours, questXp, relDue } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { Ring } from "@/components/Bars";
import { QuestBoard } from "@/components/QuestBoard";
import { NewQuestButton } from "@/components/NewQuest";
import { ProjectButton } from "@/components/ProjectForm";
import { ProjectCrew } from "@/components/ProjectCrew";
import { XPBar } from "@/components/Bars";
import { canRunProject } from "@/lib/roles";
import { projectTree, upgradeDues } from "@/lib/perks";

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
      <Link href={parent ? `/projects/${parent.id}` : "/projects"} className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> {parent ? `${parent.emoji} ${parent.title}` : "Projects"}</Link>
      <section className="card relative overflow-hidden p-5 sm:p-6" style={{ borderTop: `3px solid ${p.color}` }}>
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full blur-3xl" style={{ background: `${p.color}2a` }} />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <span className="text-5xl animate-float sm:text-6xl">{p.emoji}</span>
          <div className="flex-1">
            {p.kind === "upgrade" && <p className="chip mb-2 border-amber/40 text-amber">🏗️ House upgrade · free work</p>}
            <h1 className="text-2xl font-bold sm:text-3xl">{p.title}</h1>
            {p.description && <p className="mt-2 whitespace-pre-wrap text-muted">{p.description}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              {lead && <Link href={`/residents/${lead.handle}`} className="chip"><Avatar r={lead} size={18} /> Led by {lead.name}</Link>}
              {p.due_date && <span className="chip">🎯 {relDue(p.due_date)}</span>}
              <span className="chip">⏳ {fmtHours(minutes)} logged</span>
              {runs && <ProjectButton project={p} residents={h.active} />}
            </div>
          </div>
          <Ring value={treeQs.length ? treeDone / treeQs.length : 0} size={96} color={p.color}>
            <span className="text-xl font-bold">{treeQs.length ? Math.round((treeDone / treeQs.length) * 100) : 0}%</span>
            <span className="text-[10px] text-muted">{treeDone}/{treeQs.length}</span>
          </Ring>
        </div>
        {contrib.size > 0 && (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            <span className="label mr-2 self-center">Crew</span>
            {[...contrib.entries()].map(([rid, xp]) => {
              const r = h.residents.find((x) => x.id === rid);
              return r ? <span key={rid} className="chip"><Avatar r={r} size={18} /> {r.name.split(" ")[0]} · {xp} XP</span> : null;
            })}
          </div>
        )}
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
                  <Link href={`/projects/${sp.id}`} className="flex items-center gap-3 rounded-xl border border-line p-3 active:bg-white/5">
                    <span className="text-2xl">{sp.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{sp.title}</span>
                      <span className="block text-xs text-muted">{sl ? `🧭 ${sl.name.split(" ")[0]} · ` : ""}{sd}/{sq.length} quests</span>
                      <span className="mt-1.5 block"><XPBar progress={sq.length ? sd / sq.length : 0} height={5} color={sp.color} /></span>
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
        <section className="card border-amber/40 p-5" aria-label="Free work">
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
