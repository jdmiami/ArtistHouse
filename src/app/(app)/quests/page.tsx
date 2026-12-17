import Link from "next/link";
import { requireMe } from "@/lib/session";
import { getHouse, suggestAssignee } from "@/lib/data";
import { CATEGORIES, ZONES } from "@/lib/game";
import { QuestBoard } from "@/components/QuestBoard";
import { NewQuestButton } from "@/components/NewQuest";
import { BoardSwitch } from "@/components/Nav";

type SP = Promise<{ zone?: string; who?: string; project?: string; cat?: string; q?: string }>;

export default async function QuestsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireMe();
  const sp = await searchParams;
  const h = await getHouse();
  let qs = h.quests;
  if (sp.zone) qs = qs.filter((q) => q.zone === sp.zone);
  if (sp.cat) qs = qs.filter((q) => q.category === sp.cat);
  if (sp.project) qs = qs.filter((q) => q.project_id === sp.project);
  if (sp.who === "me") qs = qs.filter((q) => q.assignee_id === me.id);
  else if (sp.who === "open") qs = qs.filter((q) => !q.assignee_id);
  else if (sp.who) qs = qs.filter((q) => q.assignee_id === sp.who);
  if (sp.q) {
    const n = sp.q.toLowerCase();
    qs = qs.filter((q) => q.title.toLowerCase().includes(n) || q.description?.toLowerCase().includes(n));
  }
  const pri = { urgent: 0, high: 1, normal: 2, low: 3 } as const;
  qs = [...qs].sort((a, b) =>
    a.status === "done" && b.status === "done"
      ? (b.completed_at ?? "").localeCompare(a.completed_at ?? "")
      : pri[a.priority] - pri[b.priority] || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
  );
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/quests${p.size ? `?${p}` : ""}`;
  };
  const next = suggestAssignee(h);
  const zone = ZONES.find((z) => z.id === sp.zone);

  return (
    <div className="space-y-4 md:space-y-5">
      <BoardSwitch />
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold md:text-3xl">Quest board {zone && <span className="block truncate text-base text-muted md:inline md:text-3xl">· {zone.emoji} {zone.name}</span>}</h1>
          <p className="hidden text-sm text-muted md:block">Drag between columns, or use the arrows. Sorted by urgency then due date — nothing else.</p>
          <p className="text-xs text-muted md:hidden">Sorted by urgency, then due date. Nothing else.</p>
        </div>
        <NewQuestButton residents={h.active} projects={h.projects} suggestion={next ? { name: next.r.name, reason: next.reason } : null} defaults={{ zone: sp.zone, project_id: sp.project }} openOnParam />
      </div>

      <div className="flex flex-col gap-2.5 md:gap-3 md:rounded-[18px] md:border md:border-line md:bg-text/[.03] md:p-3">
        <form className="flex gap-2" action="/quests" role="search">
          {Object.entries(sp).filter(([k, v]) => k !== "q" && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <input name="q" type="search" enterKeyHint="search" defaultValue={sp.q} placeholder="Search quests…" className="input" />
          <button className="btn max-md:hidden">Search</button>
        </form>
        <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          {[["", "Everyone"], ["me", "Mine"], ["open", "Up for grabs"]].map(([v, l]) => (
            <Link key={v} href={link({ who: v || undefined })} className={`chip ${(sp.who ?? "") === v ? "border-lime text-lime" : ""}`}>{l}</Link>
          ))}
          <span className="mx-1 w-px bg-line" />
          <Link href={link({ zone: undefined })} className={`chip ${!sp.zone ? "border-cyan text-cyan" : ""}`}>All rooms</Link>
          {ZONES.map((z) => (
            <Link key={z.id} href={link({ zone: z.id })} className={`chip ${sp.zone === z.id ? "border-cyan text-cyan" : ""}`}>{z.emoji} {z.name}</Link>
          ))}
          <span className="mx-1 w-px bg-line" />
          {CATEGORIES.map((c) => (
            <Link key={c.id} href={link({ cat: sp.cat === c.id ? undefined : c.id })} className={`chip ${sp.cat === c.id ? "border-pink text-pink" : ""}`}>{c.emoji} {c.label}</Link>
          ))}
        </div>
      </div>

      <QuestBoard quests={qs} residents={h.residents} projects={h.projects} meId={me.id} />
    </div>
  );
}
