import { requireMe } from "@/lib/session";
import { getHouse, getSettings } from "@/lib/data";
import { getParking } from "@/lib/life";
import { ParkingBoard } from "@/components/LifeBoards";

export const metadata = { title: "Parking" };

export default async function ParkingPage() {
  const me = await requireMe();
  const [h, s, parked] = await Promise.all([getHouse(), getSettings(), getParking()]);
  const people = h.residents.map((p) => ({ id: p.id, name: p.name, handle: p.handle, avatar_style: p.avatar_style, avatar_seed: p.avatar_seed, avatar_bg: p.avatar_bg }));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <p className="pixel text-[10px] text-pink">Commandment · Parking</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Parking board 🚗</h1>
        <p className="mt-1 text-sm text-muted">Don&apos;t block driveways or cars. Need someone to move? Ask here and their phone pings.</p>
      </header>
      <ParkingBoard parked={parked} people={people} meId={me.id} driveway={s?.driveway_spots ?? 6} />
    </div>
  );
}
