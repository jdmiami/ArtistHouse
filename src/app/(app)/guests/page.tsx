import { requireMe, can } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { getGuests } from "@/lib/life";
import { todayISO } from "@/lib/game";
import { GuestBook } from "@/components/LifeBoards";

export const metadata = { title: "Guest book" };

export default async function GuestsPage() {
  const me = await requireMe();
  const [h, guests] = await Promise.all([getHouse(), getGuests()]);
  const people = h.residents.map((p) => ({ id: p.id, name: p.name, handle: p.handle, avatar_style: p.avatar_style, avatar_seed: p.avatar_seed, avatar_bg: p.avatar_bg }));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <p className="pixel text-[10px] text-pink">Commandment · Guest policy</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Guest book 🚪</h1>
      </header>
      <GuestBook guests={guests} people={people} meId={me.id} host={can(me, "people")} today={todayISO()} />
    </div>
  );
}
