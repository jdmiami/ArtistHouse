import Link from "next/link";
import { requireMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { fmtHours, relDue } from "@/lib/game";
import { Avatar } from "@/components/Avatar";
import { XPBar } from "@/components/Bars";
import { ProjectButton } from "@/components/ProjectForm";
import { BoardSwitch } from "@/components/Nav";
import { projectTree } from "@/lib/perks";
import { InkBlock, PageHead, plural } from "@/components/Zine";
import { printOf } from "@/lib/theme";

const STATUS = { idea: "Idea", active: "On now", paused: "Paused", done: "Done" } as const;

export default async function ProjectsPage() {
  await requireMe();
  const h = await getHouse();
  const order = { active: 0, idea: 1, paused: 2, done: 3 } as const;
  // Top level here; sub-projects live inside their parent.
  const projects = h.projects.filter((p) => !p.parent_id || !h.projects.some((x) => x.id === p.parent_id)).sort((a, b) => order[a.status] - order[b.status] || a.title.localeCompare(b.title));
  return (
    <div className="space-y-4 md:space-y-5">
      <BoardSwitch />
      <PageHead title="Projects" sub="Bigger missions made of quests. Murals, rebuilds, shows, gardens." action={<ProjectButton residents={h.active} />} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {projects.map((p) => {
          const tree = projectTree(p.id, h.projects);
          const qs = h.quests.filter((q) => q.project_id && tree.has(q.project_id));
          const subCount = tree.size - 1;
          const members = h.members.filter((m) => m.project_id === p.id).map((m) => h.residents.find((r) => r.id === m.resident_id)).filter((r) => !!r);
          const done = qs.filter((q) => q.status === "done").length;
          const lead = h.residents.find((r) => r.id === p.lead_id);
          const crew = [...new Map([...members, ...qs.map((q) => h.residents.find((r) => r.id === (q.completed_by ?? q.assignee_id))).filter((r) => !!r)].map((r) => [r.id, r])).values()];
          const minutes = h.logs.filter((l) => qs.some((q) => q.id === l.quest_id)).reduce((s, l) => s + l.minutes, 0);
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className="card card-hover flex flex-col overflow-hidden">
              <InkBlock color={p.color} className="flex h-24 items-center gap-3 border-b-[1.5px] border-text px-5">
                <span className="sticker h-16 w-16 text-3xl">{p.emoji}</span>
                <span className="ml-auto flex flex-col items-end gap-1.5">
                  <span className={`stamp ${p.status === "active" ? "text-red" : p.status === "done" ? "text-lime" : ""}`}>{STATUS[p.status]}</span>
                  {p.kind === "upgrade" && <span className="stamp !rotate-2">Upgrade</span>}
                </span>
              </InkBlock>
              <div className="flex flex-1 flex-col p-4">
                <h2 className="marker text-[1.65rem] leading-tight">{p.title}</h2>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>}
                <div className="mt-auto pt-3">
                  {qs.length > 0 && <div className="mb-1.5"><XPBar progress={done / qs.length} color={printOf(p.color)} /></div>}
                  <p className="flex justify-between gap-3 text-xs">
                    <span>{[qs.length ? `${done} of ${plural(qs.length, "quest")} done` : "No quests yet", subCount ? plural(subCount, "sub-project") : null].filter(Boolean).join(" · ")}</span>
                    {minutes > 0 && <span className="text-muted">{fmtHours(minutes)} logged</span>}
                  </p>
                </div>
                {(crew.length > 0 || lead || p.due_date) && (
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex -space-x-1.5">
                      {lead && <Avatar r={lead} size={30} />}
                      {crew.filter((r) => r.id !== lead?.id).slice(0, 5).map((r) => <Avatar key={r.id} r={r} size={30} />)}
                    </div>
                    {p.due_date && <span className="pixel text-[10px]">Due {relDue(p.due_date)}</span>}
                  </div>
                )}
              </div>
            </Link>
          );
        })}
        {!projects.length && <p className="card p-6 text-muted sm:col-span-2">No projects yet. Start one — or ask the Oracle: “new project Rooftop Garden”.</p>}
      </div>
    </div>
  );
}
