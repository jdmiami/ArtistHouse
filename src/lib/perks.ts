import type { Perk, PerkVote, Project, Quest, Resident, WorkLog } from "./game";

/** All project ids in a project's tree (itself + sub-projects, any depth). */
export function projectTree(rootId: string, projects: Pick<Project, "id" | "parent_id">[]) {
  const ids = new Set([rootId]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of projects) if (p.parent_id && ids.has(p.parent_id) && !ids.has(p.id)) { ids.add(p.id); grew = true; }
  }
  return ids;
}

/** Free work each active resident has given to a bought perk's upgrade project, against what's asked. */
export function upgradeDues(
  perk: Pick<Perk, "project_id" | "free_hours_each">,
  h: { active: Resident[]; projects: Project[]; quests: Pick<Quest, "id" | "project_id">[]; logs: WorkLog[] },
) {
  if (!perk.project_id) return [];
  const tree = projectTree(perk.project_id, h.projects);
  const questIds = new Set(h.quests.filter((q) => q.project_id && tree.has(q.project_id)).map((q) => q.id));
  const goal = perk.free_hours_each * 60;
  return [...h.active]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => {
      const given = h.logs.filter((l) => l.resident_id === r.id && l.kind === "free" && l.quest_id && questIds.has(l.quest_id)).reduce((s, l) => s + l.minutes, 0);
      return { r, given, goal, done: goal > 0 && given >= goal };
    });
}

/** Most votes first, then newest. The order is shown on the page — nothing else ranks perks. */
export function rankPerks<P extends Pick<Perk, "id" | "created_at">>(perks: P[], votes: PerkVote[]) {
  const count = (id: string) => votes.filter((v) => v.perk_id === id).length;
  return [...perks].sort((a, b) => count(b.id) - count(a.id) || b.created_at.localeCompare(a.created_at));
}
