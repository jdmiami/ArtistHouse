/** Instant search over the house, run on the phone: no network, no index server. */
export type SearchItem = { kind: "quest" | "person" | "project" | "room" | "page"; label: string; sub?: string; href: string; emoji?: string };

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function searchHouse(items: SearchItem[], query: string, limit = 7): SearchItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const label = fold(item.label);
    const hay = `${label} ${fold(item.sub ?? "")}`;
    if (!words.every((w) => hay.includes(w))) continue;
    let score = 0;
    for (const w of words) {
      if (label.startsWith(w)) score += 6;
      else if (label.includes(` ${w}`)) score += 4;
      else if (label.includes(w)) score += 2;
      else score += 1;
    }
    if (item.kind === "page") score += 1; // "perks" should land on the Perks page first
    scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.item.label.length - b.item.label.length).slice(0, limit).map((s) => s.item);
}
