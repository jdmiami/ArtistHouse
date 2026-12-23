import { requireMe } from "@/lib/session";
import { getHouse, getSettings } from "@/lib/data";
import { getParking } from "@/lib/life";
import { ParkingBoard } from "@/components/LifeBoards";
import { PageHead } from "@/components/Zine";

export const metadata = { title: "Parking" };

export default async function ParkingPage() {
  const me = await requireMe();
  const [h, s, parked] = await Promise.all([getHouse(), getSettings(), getParking()]);
  const people = h.residents.map((p) => ({ id: p.id, name: p.name, handle: p.handle, avatar_style: p.avatar_style, avatar_seed: p.avatar_seed, avatar_bg: p.avatar_bg }));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead kicker="Commandment · Parking" title="Parking board" sub={<>Don&apos;t block driveways or cars. Need someone to move? Ask here and their phone pings.</>} />
      <ParkingBoard parked={parked} people={people} meId={me.id} driveway={s?.driveway_spots ?? 6} />
    </div>
  );
}
