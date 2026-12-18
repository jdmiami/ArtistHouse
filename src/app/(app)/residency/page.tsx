import { requireMe } from "@/lib/session";
import { getHouse, getSettings } from "@/lib/data";
import { getResidency } from "@/lib/life";
import { residencyLabel } from "@/lib/commandments";
import { ResidencyBoard } from "@/components/LifeBoards";

export const metadata = { title: "Residency night" };

export default async function ResidencyPage() {
  const me = await requireMe();
  const [h, s, r] = await Promise.all([getHouse(), getSettings(), getResidency()]);
  const people = h.active
    .map((p) => ({ id: p.id, name: p.name, handle: p.handle, avatar_style: p.avatar_style, avatar_seed: p.avatar_seed, avatar_bg: p.avatar_bg }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="mx-auto max-w-4xl">
      <ResidencyBoard night={r.night} nextWeek={r.nextWeek} prev={r.prev} goals={r.goals} checkedIn={r.checkedIn} people={people} meId={me.id} when={residencyLabel(s ?? {})} />
    </div>
  );
}
