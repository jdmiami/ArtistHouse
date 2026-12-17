import "server-only";
import { notifyLater } from "./push";
import { z } from "zod";
import { db } from "./db";
import { getHouse, logActivity, suggestAssignee, workKindForQuest, type House } from "./data";
import { addDaysISO, CATEGORIES, PRIORITIES, RECURRENCES, todayISO, ZONES, type Resident } from "./game";

// Every way the Oracle (AI or offline parser) can change the house. One executor, one set of rules.
export const CommandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("add_quest"),
    title: z.string().min(1),
    description: z.string().optional(),
    zone: z.string().optional(),
    category: z.string().optional(),
    priority: z.string().optional(),
    points: z.number().optional(),
    est_minutes: z.number().optional(),
    assignee: z.string().optional().describe("resident name/handle, 'me', or 'auto' for fair rotation"),
    project: z.string().optional(),
    due: z.string().optional().describe("YYYY-MM-DD"),
    recurrence: z.string().optional(),
  }),
  z.object({
    type: z.literal("update_quest"),
    quest: z.string().describe("quest title words or id"),
    status: z.enum(["todo", "doing", "review", "done"]).optional(),
    assignee: z.string().optional(),
    priority: z.string().optional(),
    due: z.string().optional(),
    points: z.number().optional(),
    project: z.string().optional(),
  }),
  z.object({ type: z.literal("complete_quest"), quest: z.string() }),
  z.object({ type: z.literal("claim_quest"), quest: z.string() }),
  z.object({
    type: z.literal("add_project"),
    title: z.string().min(1),
    description: z.string().optional(),
    emoji: z.string().optional(),
    lead: z.string().optional(),
    due: z.string().optional(),
  }),
  z.object({
    type: z.literal("log_hours"),
    minutes: z.number().positive(),
    note: z.string().optional(),
    quest: z.string().optional(),
    date: z.string().optional(),
  }),
  z.object({ type: z.literal("kudos"), to: z.string(), note: z.string().optional() }),
  z.object({ type: z.literal("navigate"), path: z.string() }),
  z.object({ type: z.literal("say"), text: z.string() }),
]);
export type Command = z.infer<typeof CommandSchema>;

export type CommandResult = { ok: boolean; text: string; link?: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export function findResident(h: House, q: string | undefined, me: Resident): Resident | null {
  if (!q) return null;
  const n = norm(q.replace(/^@/, ""));
  if (["me", "myself", "i"].includes(n)) return me;
  return (
    h.active.find((r) => r.handle === n || norm(r.name) === n) ??
    h.active.find((r) => norm(r.name).split(" ")[0] === n) ??
    h.active.find((r) => norm(r.name).includes(n) || r.handle.includes(n.replace(/ /g, "-"))) ??
    null
  );
}

export function findQuest(h: House, q: string, includeDone = false) {
  const pool = h.quests.filter((x) => includeDone || x.status !== "done");
  const byId = pool.find((x) => x.id === q || x.id.startsWith(q));
  if (byId) return byId;
  const n = norm(q);
  const exact = pool.find((x) => norm(x.title) === n);
  if (exact) return exact;
  const words = n.split(" ").filter((w) => w.length > 2);
  let best: (typeof pool)[number] | null = null;
  let bestScore = 0;
  for (const x of pool) {
    const t = norm(x.title);
    const score = words.filter((w) => t.includes(w)).length / Math.max(1, words.length);
    if (score > bestScore) {
      best = x;
      bestScore = score;
    }
  }
  return bestScore >= 0.5 ? best : null;
}

function findProject(h: House, q?: string) {
  if (!q) return null;
  const n = norm(q);
  return h.projects.find((p) => norm(p.title) === n) ?? h.projects.find((p) => norm(p.title).includes(n)) ?? null;
}

const pick = <T extends { id: string; label: string }>(list: T[], v: string | undefined, fallback: T["id"]): T["id"] => {
  const n = v ? norm(v) : "";
  return list.find((x) => x.id === n || norm(x.label) === n)?.id ?? fallback;
};
const validDate = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);

export async function completeQuestById(questId: string, me: Resident) {
  const sb = db();
  const { data: q } = await sb.from("quests").select("*").eq("id", questId).maybeSingle();
  if (!q) return { ok: false, text: "Quest not found." };
  if (q.status === "done") return { ok: true, text: `“${q.title}” was already done.` };
  const now = new Date().toISOString();
  await sb.from("quests").update({ status: "done", completed_at: now, completed_by: me.id }).eq("id", q.id);
  await logActivity(me.id, "completed", `${me.name} completed “${q.title}” (+${q.points} XP)`, `/quests/${q.id}`);
  // Recurring quests respawn — chores never silently disappear.
  const rec = RECURRENCES.find((r) => r.id === q.recurrence);
  if (rec && rec.days > 0) {
    const base = q.due_date && q.due_date > todayISO() ? q.due_date : todayISO();
    const { id: _id, created_at: _c, started_at: _s, completed_at: _ca, completed_by: _cb, verified_by: _v, ...rest } = q;
    void _id; void _c; void _s; void _ca; void _cb; void _v;
    await sb.from("quests").insert({ ...rest, status: "todo", due_date: addDaysISO(base, rec.days) });
  }
  return { ok: true, text: `🏆 Completed “${q.title}” (+${q.points} XP)${rec && rec.days > 0 ? " — next one scheduled" : ""}`, link: `/quests/${q.id}` };
}

export async function executeCommands(cmds: Command[], me: Resident): Promise<CommandResult[]> {
  const results: CommandResult[] = [];
  const sb = db();
  for (const c of cmds) {
    const h = await getHouse(); // cached per request; fine for small batches
    try {
      switch (c.type) {
        case "say":
          results.push({ ok: true, text: c.text });
          break;
        case "navigate":
          results.push({ ok: true, text: `Opening ${c.path}`, link: c.path.startsWith("/") ? c.path : `/${c.path}` });
          break;
        case "add_quest": {
          let assignee = c.assignee === "auto" ? suggestAssignee(h)?.r ?? null : findResident(h, c.assignee, me);
          if (c.assignee && c.assignee !== "auto" && !assignee) assignee = null;
          const project = findProject(h, c.project);
          const row = {
            title: c.title.slice(0, 140),
            description: c.description ?? null,
            zone: ZONES.find((z) => z.id === norm(c.zone ?? "") || norm(z.name) === norm(c.zone ?? ""))?.id ?? "common",
            category: pick(CATEGORIES, c.category, "maintenance"),
            priority: pick(PRIORITIES, c.priority, "normal"),
            points: Math.max(1, Math.min(200, Math.round(c.points ?? 10))),
            est_minutes: Math.max(5, Math.round(c.est_minutes ?? 30)),
            assignee_id: assignee?.id ?? null,
            project_id: project?.id ?? null,
            due_date: validDate(c.due),
            recurrence: pick(RECURRENCES, c.recurrence, "none"),
            created_by: me.id,
          };
          const { data, error } = await sb.from("quests").insert(row).select("id").single();
          if (error) throw error;
          await logActivity(me.id, "created", `${me.name} posted quest “${row.title}”${assignee ? ` for ${assignee.name}` : ""}`, `/quests/${data.id}`);
          if (assignee && assignee.id !== me.id)
            notifyLater([assignee.id], "assigned", { title: `🗡️ ${me.name} gave you a quest`, body: row.title, url: `/quests/${data.id}`, tag: `quest-${data.id}` });
          results.push({
            ok: true,
            text: `📜 New quest “${row.title}”${assignee ? ` → ${assignee.name}` : ""}${project ? ` in ${project.title}` : ""}${row.due_date ? ` · due ${row.due_date}` : ""}`,
            link: `/quests/${data.id}`,
          });
          break;
        }
        case "update_quest": {
          const q = findQuest(h, c.quest, true);
          if (!q) {
            results.push({ ok: false, text: `Couldn't find a quest matching “${c.quest}”.` });
            break;
          }
          if (c.status === "done") {
            results.push(await completeQuestById(q.id, me));
            break;
          }
          const patch: Record<string, unknown> = {};
          if (c.status) patch.status = c.status;
          if (c.status === "doing") patch.started_at = new Date().toISOString();
          if (c.assignee) {
            const r = c.assignee === "auto" ? suggestAssignee(h)?.r : findResident(h, c.assignee, me);
            if (r) {
              patch.assignee_id = r.id;
              if (r.id !== me.id && r.id !== q.assignee_id)
                notifyLater([r.id], "assigned", { title: `🗡️ ${me.name} gave you a quest`, body: q.title, url: `/quests/${q.id}`, tag: `quest-${q.id}` });
            }
            else if (["nobody", "none", "unassigned"].includes(norm(c.assignee))) patch.assignee_id = null;
          }
          if (c.priority) patch.priority = pick(PRIORITIES, c.priority, q.priority);
          if (validDate(c.due)) patch.due_date = c.due;
          if (c.points) patch.points = Math.max(1, Math.min(200, Math.round(c.points)));
          if (c.project) patch.project_id = findProject(h, c.project)?.id ?? q.project_id;
          if (!Object.keys(patch).length) {
            results.push({ ok: false, text: `Nothing to change on “${q.title}”.` });
            break;
          }
          await sb.from("quests").update(patch).eq("id", q.id);
          await logActivity(me.id, "updated", `${me.name} updated “${q.title}”`, `/quests/${q.id}`);
          results.push({ ok: true, text: `✏️ Updated “${q.title}”`, link: `/quests/${q.id}` });
          break;
        }
        case "complete_quest": {
          const q = findQuest(h, c.quest);
          results.push(q ? await completeQuestById(q.id, me) : { ok: false, text: `Couldn't find an open quest matching “${c.quest}”.` });
          break;
        }
        case "claim_quest": {
          const q = findQuest(h, c.quest);
          if (!q) {
            results.push({ ok: false, text: `Couldn't find an open quest matching “${c.quest}”.` });
            break;
          }
          await sb.from("quests").update({ assignee_id: me.id, status: "doing", started_at: new Date().toISOString() }).eq("id", q.id);
          await logActivity(me.id, "claimed", `${me.name} took on “${q.title}”`, `/quests/${q.id}`);
          results.push({ ok: true, text: `⚔️ You claimed “${q.title}”`, link: `/quests/${q.id}` });
          break;
        }
        case "add_project": {
          const lead = findResident(h, c.lead, me) ?? me;
          const { data, error } = await sb
            .from("projects")
            .insert({ title: c.title.slice(0, 100), description: c.description ?? null, emoji: c.emoji?.slice(0, 8) || "🛠️", lead_id: lead.id, due_date: validDate(c.due), created_by: me.id })
            .select("id")
            .single();
          if (error) throw error;
          await logActivity(me.id, "created", `${me.name} started project “${c.title}”`, `/projects/${data.id}`);
          results.push({ ok: true, text: `🚀 New project “${c.title}” led by ${lead.name}`, link: `/projects/${data.id}` });
          break;
        }
        case "log_hours": {
          const q = c.quest ? findQuest(h, c.quest, true) : null;
          const minutes = Math.round(Math.min(c.minutes, 16 * 60));
          await sb.from("work_logs").insert({ resident_id: me.id, quest_id: q?.id ?? null, minutes, note: c.note ?? q?.title ?? null, work_date: validDate(c.date) ?? todayISO(), kind: await workKindForQuest(q?.id) });
          await logActivity(me.id, "logged", `${me.name} logged ${(minutes / 60).toFixed(1).replace(/\.0$/, "")}h${c.note ? ` — ${c.note}` : ""}`, "/exchange");
          results.push({ ok: true, text: `⏳ Logged ${(minutes / 60).toFixed(1).replace(/\.0$/, "")}h${q ? ` on “${q.title}”` : ""}`, link: "/exchange" });
          break;
        }
        case "kudos": {
          const to = findResident(h, c.to, me);
          if (!to || to.id === me.id) {
            results.push({ ok: false, text: to ? "Kudos are for others 💌" : `Who is “${c.to}”?` });
            break;
          }
          await sb.from("kudos").insert({ from_id: me.id, to_id: to.id, note: c.note ?? null });
          await logActivity(me.id, "kudos", `${me.name} thanked ${to.name}${c.note ? `: “${c.note}”` : ""}`, `/residents/${to.handle}`);
          results.push({ ok: true, text: `💌 Kudos sent to ${to.name}`, link: `/residents/${to.handle}` });
          break;
        }
      }
    } catch (e) {
      results.push({ ok: false, text: `Failed: ${(e as Error).message}` });
    }
  }
  return results;
}
