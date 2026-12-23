import { requireMe, can } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { getGuests } from "@/lib/life";
import { todayISO } from "@/lib/game";
import { GuestBook } from "@/components/LifeBoards";
import { PageHead } from "@/components/Zine";

export const metadata = { title: "Guest book" };

export default async function GuestsPage() {
  const me = await requireMe();
  const [h, guests] = await Promise.all([getHouse(), getGuests()]);
  const people = h.residents.map((p) => ({ id: p.id, name: p.name, handle: p.handle, avatar_style: p.avatar_style, avatar_seed: p.avatar_seed, avatar_bg: p.avatar_bg }));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead kicker="Commandment · Guest policy" title="Guest book" />
      <GuestBook guests={guests} people={people} meId={me.id} host={can(me, "people")} today={todayISO()} />
    </div>
  );
}
