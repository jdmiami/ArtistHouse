import Link from "next/link";
import { requireMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { fmtHours, relDue } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { XPBar } from "@/components/Bars";
import { ProjectButton } from "@/components/ProjectForm";
import { BoardSwitch } from "@/components/Nav";

const STATUS = { idea: "💭 Idea", active: "🔥 Active", paused: "⏸ Paused", done: "✅ Done" } as const;

export default async function ProjectsPage() {
  await requireMe();
  const h = await getHouse();
  const order = { active: 0, idea: 1, paused: 2, done: 3 } as const;
  const projects = [...h.projects].sort((a, b) => order[a.status] - order[b.status] || a.title.localeCompare(b.title));
  return (
    <div className="space-y-4 md:space-y-5">
      <BoardSwitch />
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold md:text-3xl">Projects</h1>
          <p className="text-sm text-muted">Bigger missions made of quests. Murals, rebuilds, shows, gardens.</p>
        </div>
        <ProjectButton residents={h.active} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {projects.map((p) => {
          const qs = h.quests.filter((q) => q.project_id === p.id);
          const done = qs.filter((q) => q.status === "done").length;
          const lead = h.residents.find((r) => r.id === p.lead_id);
          const crew = [...new Set(qs.map((q) => q.completed_by ?? q.assignee_id).filter(Boolean))].map((id) => h.residents.find((r) => r.id === id)!).filter(Boolean);
          const minutes = h.logs.filter((l) => qs.some((q) => q.id === l.quest_id)).reduce((s, l) => s + l.minutes, 0);
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className="card card-hover relative overflow-hidden p-5" style={{ borderTop: `3px solid ${p.color}` }}>
              <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full blur-2xl" style={{ background: `${p.color}33` }} />
              <div className="flex items-start justify-between">
                <span className="text-4xl">{p.emoji}</span>
                <span className="chip">{STATUS[p.status]}</span>
              </div>
              <h2 className="mt-3 text-lg font-bold">{p.title}</h2>
              {p.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>}
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs"><span>{done}/{qs.length} quests</span><span className="text-muted">{fmtHours(minutes)} logged</span></div>
                <XPBar progress={qs.length ? done / qs.length : 0} color={p.color} />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div className="flex -space-x-2">
                  {lead && <Avatar r={lead} size={28} ring />}
                  {crew.filter((r) => r.id !== lead?.id).slice(0, 5).map((r) => <Avatar key={r.id} r={r} size={28} />)}
                </div>
                {p.due_date && <span className="text-xs text-muted">🎯 {relDue(p.due_date)}</span>}
              </div>
            </Link>
          );
        })}
        {!projects.length && <p className="card p-6 text-muted sm:col-span-2">No projects yet. Start one — or ask the Oracle: “new project Rooftop Garden”.</p>}
      </div>
    </div>
  );
}
