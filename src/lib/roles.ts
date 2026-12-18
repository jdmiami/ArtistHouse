// Who can do what. Pure and shared by server and client — shown to residents on /how.
import type { Project, Resident } from "./game";

export type Title = "owner" | "leader" | "property" | "exchange" | "pages" | "treasurer";
export type Cap = "people" | "quests" | "hours" | "pages" | "perks" | "projects" | "money";

export const TITLES: { id: Title; label: string; emoji: string; blurb: string; caps: Cap[] }[] = [
  { id: "owner", label: "Owner", emoji: "👑", blurb: "Owns the house. Offers perks & amenities, can do everything.", caps: ["people", "quests", "hours", "pages", "perks", "projects", "money"] },
  { id: "leader", label: "Community leader", emoji: "🌟", blurb: "Runs the community day to day. Same powers as an admin.", caps: ["people", "quests", "hours", "pages", "perks", "projects", "money"] },
  { id: "property", label: "Property manager", emoji: "🏠", blurb: "Looks after the building: verifies, edits and removes any quest, runs every project.", caps: ["quests", "projects"] },
  { id: "exchange", label: "Work-exchange manager", emoji: "⏳", blurb: "Keeps the hours ledger honest: verifies or removes hours, sets weekly commitments.", caps: ["hours"] },
  { id: "pages", label: "Page manager", emoji: "📝", blurb: "Keeps the house page up to date: name, welcome notice and house rules.", caps: ["pages"] },
  { id: "treasurer", label: "Rent keeper", emoji: "💰", blurb: "Tracks rent and deposits: records and confirms payments, posts charges and refunds.", caps: ["money"] },
];
export const titleById = (id: string) => TITLES.find((t) => t.id === id);

export const CAP_LABEL: Record<Cap, string> = {
  people: "manage residents & roles",
  quests: "verify / edit / remove any quest",
  hours: "verify / remove hours, set commitments",
  pages: "edit the house page",
  perks: "offer & decide perks",
  projects: "run every project",
  money: "track rent & deposits",
};

type Who = Pick<Resident, "role"> & { titles?: string[] | null };

/** Capabilities from the access level + every house role a person holds. */
export function capsOf(r: Who): Set<Cap> {
  const caps = new Set<Cap>();
  if (r.role === "admin") TITLES[0].caps.forEach((c) => caps.add(c));
  if (r.role === "steward") (["quests", "hours"] as Cap[]).forEach((c) => caps.add(c));
  for (const t of r.titles ?? []) titleById(t)?.caps.forEach((c) => caps.add(c));
  return caps;
}
export const can = (r: Who | null | undefined, cap: Cap) => !!r && capsOf(r).has(cap);

export type Member = { project_id: string; resident_id: string; role: "maintainer" | "crew" };

export const PROJECT_ROLES = [
  { id: "lead", label: "Lead", emoji: "🧭", blurb: "Owns the project and its sub-projects." },
  { id: "maintainer", label: "Maintainer", emoji: "🛠️", blurb: "Co-runs it: edits, adds quests, verifies work." },
  { id: "crew", label: "Crew", emoji: "🔨", blurb: "Works on it. Quests show up for them first." },
] as const;

/** Lead or maintainer of this project or any project above it — or anyone with the "projects" capability. */
export function canRunProject(me: Who & { id: string }, project: Pick<Project, "id" | "lead_id" | "parent_id">, projects: Pick<Project, "id" | "lead_id" | "parent_id">[], members: Member[]) {
  if (can(me, "projects")) return true;
  const seen = new Set<string>();
  let p: Pick<Project, "id" | "lead_id" | "parent_id"> | undefined = project;
  while (p && !seen.has(p.id)) {
    seen.add(p.id);
    if (p.lead_id === me.id) return true;
    if (members.some((m) => m.project_id === p!.id && m.resident_id === me.id && m.role === "maintainer")) return true;
    p = p.parent_id ? projects.find((x) => x.id === p!.parent_id) : undefined;
  }
  return false;
}

export function projectRoleOf(residentId: string, project: Pick<Project, "id" | "lead_id">, members: Member[]) {
  if (project.lead_id === residentId) return "lead" as const;
  return members.find((m) => m.project_id === project.id && m.resident_id === residentId)?.role ?? null;
}
