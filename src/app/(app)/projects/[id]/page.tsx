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

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMe();
  const { id } = await params;
  const h = await getHouse();
  const p = h.projects.find((x) => x.id === id);
  if (!p) notFound();
  const qs = h.quests.filter((q) => q.project_id === p.id);
  const done = qs.filter((q) => q.status === "done");
  const lead = h.residents.find((r) => r.id === p.lead_id);
  const minutes = h.logs.filter((l) => qs.some((q) => q.id === l.quest_id)).reduce((s, l) => s + l.minutes, 0);
  const contrib = new Map<string, number>();
  for (const q of done) if (q.completed_by) contrib.set(q.completed_by, (contrib.get(q.completed_by) ?? 0) + questXp(q));
  const next = suggestAssignee(h);
  return (
    <div className="space-y-5">
      <Link href="/projects" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Projects</Link>
      <section className="card relative overflow-hidden p-5 sm:p-6" style={{ borderTop: `3px solid ${p.color}` }}>
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full blur-3xl" style={{ background: `${p.color}2a` }} />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <span className="text-5xl animate-float sm:text-6xl">{p.emoji}</span>
          <div className="flex-1">
            <h1 className="text-2xl font-bold sm:text-3xl">{p.title}</h1>
            {p.description && <p className="mt-2 whitespace-pre-wrap text-muted">{p.description}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              {lead && <Link href={`/residents/${lead.handle}`} className="chip"><Avatar r={lead} size={18} /> Led by {lead.name}</Link>}
              {p.due_date && <span className="chip">🎯 {relDue(p.due_date)}</span>}
              <span className="chip">⏳ {fmtHours(minutes)} logged</span>
              <ProjectButton project={p} residents={h.active} />
            </div>
          </div>
          <Ring value={qs.length ? done.length / qs.length : 0} size={96} color={p.color}>
            <span className="text-xl font-bold">{qs.length ? Math.round((done.length / qs.length) * 100) : 0}%</span>
            <span className="text-[10px] text-muted">{done.length}/{qs.length}</span>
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
      <div className="flex items-center justify-between">
        <h2 className="pixel text-sm">Project quests</h2>
        <NewQuestButton residents={h.active} projects={h.projects} defaults={{ project_id: p.id, category: "project" }} suggestion={next ? { name: next.r.name, reason: next.reason } : null} label="Add quest" />
      </div>
      <QuestBoard quests={qs} residents={h.residents} projects={h.projects} meId={me.id} />
    </div>
  );
}
