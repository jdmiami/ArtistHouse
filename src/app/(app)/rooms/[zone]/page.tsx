import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, QrCode } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getHouse, suggestAssignee } from "@/lib/data";
import { isOverdue, timeAgo, ZONES } from "@/lib/game";
import { QuestCard } from "@/components/QuestCard";
import { NewQuestButton } from "@/components/NewQuest";
import { SnapButton } from "@/components/SnapQuest";
import { Avatar } from "@/components/Avatar";
import { BackLink } from "@/components/Zine";

const pri = { urgent: 0, high: 1, normal: 2, low: 3 } as const;

/** One room of the house. Room tags (QR stickers / NFC) point here. */
export default async function RoomPage({ params }: { params: Promise<{ zone: string }> }) {
  const me = await requireMe();
  const { zone: id } = await params;
  const z = ZONES.find((x) => x.id === id);
  if (!z) notFound();
  const h = await getHouse();
  const here = h.quests.filter((q) => q.zone === z.id);
  const open = here.filter((q) => q.status !== "done").sort((a, b) => pri[a.priority] - pri[b.priority] || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const done = here.filter((q) => q.status === "done").sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const hot = open.filter((q) => q.priority === "urgent" || isOverdue(q)).length;
  const who = (rid: string | null) => h.residents.find((r) => r.id === rid);
  // Who keeps this room going: people who finished quests here, most first.
  const keepers = [...done.reduce((m, q) => (q.completed_by ? m.set(q.completed_by, (m.get(q.completed_by) ?? 0) + 1) : m), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([rid, n]) => ({ r: who(rid), n }))
    .filter((x) => x.r);

  return (
    <div className="space-y-4">
      <BackLink href="/">Hub</BackLink>
      <header className="card tape relative !mt-5 flex items-center gap-5 p-5">
        <span className="sticker h-20 w-20 shrink-0 text-4xl" aria-hidden>{z.emoji}</span>
        <div className="min-w-0 flex-1">
          <h1 className="riso text-[2.3rem] sm:text-5xl">{z.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {open.length ? `${open.length} open` : "All clear ✦"}
            {hot ? <span className="text-red"> · {hot} urgent or late</span> : null}
            {done.length ? ` · ${done.length} done` : ""}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <SnapButton zone={z.id} className="btn btn-primary min-h-12 flex-col gap-0.5 text-xs" />
        <NewQuestButton residents={h.active} projects={h.projects} suggestion={(() => { const s = suggestAssignee(h); return s ? { name: s.r.name, reason: s.reason } : null; })()} defaults={{ zone: z.id }} className="btn min-h-12 flex-col gap-0.5 text-xs" label="Quest here" />
        <Link href="/exchange#log" className="btn min-h-12 flex-col gap-0.5 text-xs"><Clock size={16} /> Log hours</Link>
      </div>

      <section className="space-y-2.5" aria-label="Open quests">
        <h2 className="pixel text-sm">Open here</h2>
        {open.length ? (
          open.map((q) => <QuestCard key={q.id} q={q} assignee={who(q.assignee_id)} project={h.projects.find((p) => p.id === q.project_id)} meId={me.id} />)
        ) : (
          <p className="card p-4 text-center text-sm">Nothing to do in the {z.name.toLowerCase()}. ✦ The room thanks you.</p>
        )}
      </section>

      {keepers.length > 0 && (
        <section className="card p-4" aria-label="Room keepers">
          <h2 className="pixel mb-3 text-sm">Keepers of the {z.name.toLowerCase()}</h2>
          <div className="flex flex-wrap gap-3">
            {keepers.map(({ r, n }) => (
              <Link key={r!.id} href={`/residents/${r!.handle}`} className="tap-link !gap-2 !px-0 text-sm font-semibold">
                <Avatar r={r!} size={36} /> {r!.name.split(" ")[0]} <span className="text-muted">×{n}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {done.length > 0 && (
        <section className="space-y-2" aria-label="Recently done">
          <h2 className="pixel text-sm">Recently done</h2>
          <div className="card divide-y divide-line">
          {done.slice(0, 5).map((q) => (
            <Link key={q.id} href={`/quests/${q.id}`} className="flex min-h-11 items-center justify-between gap-3 p-3 text-sm">
              <span className="truncate">✓ {q.title}</span>
              <span className="shrink-0 text-xs text-muted">{who(q.completed_by)?.name.split(" ")[0] ?? ""} {q.completed_at ? timeAgo(q.completed_at) : ""}</span>
            </Link>
          ))}
          </div>
        </section>
      )}

      <Link href="/rooms" className="btn btn-ghost w-full"><QrCode size={16} /> Room tags for every room</Link>
    </div>
  );
}
