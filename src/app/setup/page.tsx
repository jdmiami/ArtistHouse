export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getHouse, getSettings, getUnits, getRentPerson } from "@/lib/data";
import { getMe } from "@/lib/session";
import { parseCommandments } from "@/lib/commandments";
import { setupIndex, STARTER_QUESTS } from "@/lib/setup";
import { FoundForm } from "./FoundForm";
import { Walkthrough } from "./Walkthrough";

export const metadata = { title: "Set up the house" };

/** The host's walkthrough. Open to anyone until the house has a host; after that, only the host, until it's finished. */
export default async function SetupPage() {
  const s = await getSettings();
  if (!s) return <Shell><FoundForm /></Shell>;
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.role !== "admin" || setupIndex(s.setup_step) < 0) redirect("/");

  const [units, h, rent] = await Promise.all([getUnits(), getHouse(), getRentPerson(me.id)]);
  const { list, closing } = parseCommandments(s.commandments);
  const titles = new Set(h.quests.map((q) => q.title));
  return (
    <Shell>
      <Walkthrough
        startAt={setupIndex(s.setup_step)}
        me={{ handle: me.handle, name: me.name, unit_id: me.unit_id ?? null, pays: rent?.rent_override !== 0, avatar: { style: me.avatar_style, seed: me.avatar_seed, bg: me.avatar_bg } }}
        rules={{
          text: s.commandments ?? "",
          list: list.map(({ emoji, title, points }) => ({ emoji, title, points })),
          closing,
          dow: s.residency_dow ?? 3,
          start: (s.residency_start ?? "20:00").slice(0, 5),
          end: (s.residency_end ?? "24:00").slice(0, 5),
          driveway: s.driveway_spots ?? 6,
        }}
        units={units.map((u) => ({ id: u.id, name: u.name, kind: u.kind, price: u.price_month, deposit: u.deposit ?? null }))}
        rent={{ day: s.rent_due_day ?? 1, grace: s.rent_grace_days ?? 5, fee: s.late_fee, auto: s.rent_auto ?? true, how: s.rent_instructions ?? "" }}
        onBoard={STARTER_QUESTS.filter((q) => titles.has(q.title)).map((q) => q.title)}
        questCount={h.quests.length}
      />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      {children}
    </main>
  );
}
