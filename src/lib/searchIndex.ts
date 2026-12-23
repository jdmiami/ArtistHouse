import "server-only";
import type { House } from "./data";
import { ZONES, zoneById } from "./game";
import type { SearchItem } from "./search";

const PAGES: [string, string, string][] = [
  ["Hub", "/", "🏠"], ["Quest board", "/quests", "🗡️"], ["Projects", "/projects", "🗂️"], ["Hours / work exchange", "/exchange", "⏳"],
  ["House chat", "/chat", "💬"], ["Private messages: write to a manager", "/messages", "✉️"], ["Residents", "/residents", "👥"], ["Perks & upgrades", "/perks", "🎁"], ["Room tags (QR)", "/rooms", "🏷️"],
  ["Scan a room tag", "/scan", "📷"], ["House rules", "/how", "📜"], ["Help & support", "/support", "🛟"],
];

/** Everything the Oracle's instant search can jump to. Small enough to ship with the page; searched on the phone. */
export function buildSearchIndex(h: House, myHandle: string): SearchItem[] {
  const monthAgo = Date.now() - 30 * 86400_000;
  return [
    ...PAGES.map(([label, href, emoji]) => ({ kind: "page" as const, label, href, emoji })),
    { kind: "page", label: "My character & settings", href: `/residents/${myHandle}`, emoji: "🧙" },
    ...h.quests
      .filter((q) => q.status !== "done" || (q.completed_at && Date.parse(q.completed_at) > monthAgo))
      .map((q) => ({ kind: "quest" as const, label: q.title, sub: `${zoneById(q.zone).name}${q.status === "done" ? " · done" : ""}`, href: `/quests/${q.id}`, emoji: zoneById(q.zone).emoji })),
    ...h.active.map((r) => ({ kind: "person" as const, label: r.name, sub: `@${r.handle}${r.practice ? ` · ${r.practice}` : ""}`, href: `/residents/${r.handle}`, emoji: "🧑‍🎨" })),
    ...h.projects.map((p) => ({ kind: "project" as const, label: p.title, sub: "project", href: `/projects/${p.id}`, emoji: p.emoji })),
    ...ZONES.map((z) => ({ kind: "room" as const, label: z.name, sub: "room", href: `/rooms/${z.id}`, emoji: z.emoji })),
  ];
}
