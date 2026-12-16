import Link from "next/link";
import { timeAgo, type Activity, type Resident } from "@/lib/game";
import { Avatar } from "./Avatar";

// Strictly chronological. No ranking, no "for you", no infinite scroll.
export function ActivityFeed({ items, residents }: { items: Activity[]; residents: Resident[] }) {
  if (!items.length) return <p className="text-sm text-muted">Nothing yet. The house is quiet.</p>;
  return (
    <ol className="space-y-2.5">
      {items.map((a) => {
        const r = residents.find((x) => x.id === a.actor_id);
        const body = (
          <div className="flex items-start gap-2.5">
            {r ? <Avatar r={r} size={26} /> : <span className="grid h-[26px] w-[26px] place-items-center">🏠</span>}
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">{a.summary}</p>
              <p className="text-[11px] text-muted">{timeAgo(a.created_at)}</p>
            </div>
          </div>
        );
        return <li key={a.id}>{a.link ? <Link href={a.link} className="block rounded-lg hover:bg-white/5">{body}</Link> : body}</li>;
      })}
    </ol>
  );
}
