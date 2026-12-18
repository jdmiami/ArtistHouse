import { requireMe, can } from "@/lib/session";
import { getHouse, getSettings, getUnits } from "@/lib/data";
import { occupancy, usd } from "@/lib/housing";
import { todayISO } from "@/lib/game";
import { HousingBoard } from "@/components/HousingBoard";

export default async function HousingPage() {
  const me = await requireMe();
  const [h, units, settings] = await Promise.all([getHouse(), getUnits(), getSettings()]);
  const host = can(me, "people");
  const rows = occupancy(units, h.active, todayISO());
  const filled = rows.filter((r) => r.living.length).length;
  const rent = rows.reduce((s, r) => s + (r.living.length ? r.unit.price_month : 0), 0);
  const pick = (r: (typeof h.active)[number]) => ({ id: r.id, name: r.name, handle: r.handle, avatar_style: r.avatar_style, avatar_seed: r.avatar_seed, avatar_bg: r.avatar_bg, unit_id: r.unit_id ?? null });
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header>
        <h1 className="text-2xl font-bold md:text-3xl">Housing</h1>
        <p className="text-xs text-muted md:text-sm">
          {filled} of {rows.length} spots lived in · {rows.filter((r) => r.free).length} free
          {host ? ` · ${usd(rent)}/mo when everyone's paid up` : ""}
        </p>
      </header>
      <HousingBoard
        rows={rows.map((r) => ({ ...r, living: r.living.map((p) => pick(h.active.find((x) => x.id === p.id)!)) }))}
        people={h.active.map(pick)}
        host={host}
        meId={me.id}
        myUnit={me.unit_id ?? null}
        open={!!settings?.applications_open}
      />
    </div>
  );
}
