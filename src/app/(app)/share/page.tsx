import { requireMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { ShareToQuest } from "@/components/ShareToQuest";
import { PageHead } from "@/components/Zine";

export const metadata = { title: "Add a shared photo" };

export default async function SharePage() {
  const me = await requireMe();
  const h = await getHouse();
  // Mine first, then open ones, then the rest that aren't done.
  const rank = (q: (typeof h.quests)[number]) => (q.assignee_id === me.id ? 0 : !q.assignee_id ? 1 : 2);
  const quests = h.quests
    .filter((q) => q.status !== "done" || q.completed_by === me.id)
    .sort((a, b) => rank(a) - rank(b) || Number(a.status === "done") - Number(b.status === "done"))
    .slice(0, 80)
    .map((q) => ({ id: q.id, title: q.title, mine: q.assignee_id === me.id, done: q.status === "done", photos: h.photos.filter((p) => p.quest_id === q.id).length }));
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PageHead title="Add a photo to a quest" />
      <ShareToQuest quests={quests} />
    </div>
  );
}
