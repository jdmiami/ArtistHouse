import { generateText, Output } from "ai";
import { z } from "zod";
import { getMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { CommandSchema, executeCommands, type Command } from "@/lib/commands";
import { HELP_TEXT, parseCommand } from "@/lib/parse";
import { broadcastChange } from "@/lib/db";
import { CATEGORIES, isOverdue, PRIORITIES, RECURRENCES, todayISO, ZONES } from "@/lib/game";
import { revalidatePath } from "next/cache";

export const maxDuration = 30;

// If the gateway refuses (e.g. no credit/card on the account), skip it for a while so commands stay instant.
let aiDownUntil = 0;
let aiDownReason = "";
const aiConfigured = () => !process.env.AI_DISABLED && !!(process.env.VERCEL || process.env.AI_GATEWAY_API_KEY);
const aiAvailable = () => aiConfigured() && Date.now() > aiDownUntil;

async function askModel(text: string, me: { name: string; handle: string }): Promise<Command[]> {
  const h = await getHouse();
  const open = h.quests.filter((q) => q.status !== "done").slice(0, 80);
  const name = (id: string | null) => h.residents.find((r) => r.id === id)?.name ?? "unassigned";
  const context = [
    `Today: ${todayISO()} (${new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })})`,
    `Current user: ${me.name} (@${me.handle})`,
    `Residents: ${h.active.map((r) => `${r.name} (@${r.handle}, ${(h.stats.get(r.id)!.minutesThisWeek / 60).toFixed(1)}/${r.weekly_commitment_hours}h this week, ${h.stats.get(r.id)!.openAssigned} open)`).join("; ")}`,
    `Projects: ${h.projects.map((p) => `${p.title} [${p.status}]`).join("; ") || "none"}`,
    `Zones: ${ZONES.map((z) => z.id).join(", ")}`,
    `Categories: ${CATEGORIES.map((c) => c.id).join(", ")}. Priorities: ${PRIORITIES.map((p) => p.id).join(", ")}. Recurrence: ${RECURRENCES.map((r) => r.id).join(", ")}`,
    `Open quests:\n${open.map((q) => `- "${q.title}" [${q.status}, ${q.priority}, ${q.zone}, ${name(q.assignee_id)}${q.due_date ? `, due ${q.due_date}` : ""}${isOverdue(q) ? ", OVERDUE" : ""}]`).join("\n") || "none"}`,
  ].join("\n");

  const { output } = await generateText({
    model: process.env.AI_MODEL || "google/gemini-3.1-flash-lite",
    output: Output.object({ schema: z.object({ commands: z.array(CommandSchema).max(12) }) }),
    system: `You are the House Oracle for an artist residency's shared maintenance & work-exchange app.
Turn the user's message into commands. Rules:
- Use add_quest for new chores/tasks (pick a sensible zone, category, points 5-50 scaled by effort, est_minutes). Use assignee "auto" when they ask to assign fairly / to whoever is free.
- Refer to existing quests by their exact title. Refer to people by @handle.
- Dates must be YYYY-MM-DD, computed from Today.
- log_hours is always for the current user; convert hours to minutes.
- For questions (what's urgent, who has capacity, summaries), answer with a single short "say" command using only the data below — never invent data.
- Never delete anything. If unclear, use "say" to ask a short clarifying question.
DATA:
${context}`,
    prompt: text,
    maxRetries: 1,
  });
  return output?.commands ?? [];
}

export async function POST(req: Request) {
  const me = await getMe();
  if (!me) return Response.json({ results: [{ ok: false, text: "Please sign in." }] }, { status: 401 });
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  const input = (text ?? "").slice(0, 1000).trim();
  if (!input) return Response.json({ results: [] });

  let commands: Command[] | null = null;
  let engine: "parser" | "ai" = "parser";
  const forceParser = input.startsWith("/");

  if (!forceParser && aiAvailable()) {
    try {
      commands = await askModel(input, me);
      engine = "ai";
    } catch (e) {
      const msg = (e as Error).message ?? "";
      console.error("oracle ai error", msg);
      aiDownUntil = Date.now() + 10 * 60_000;
      aiDownReason = /credit card|customer_verification/i.test(msg)
        ? "AI is paused: the Vercel account needs a card on file to unlock its free AI Gateway credits."
        : "AI is temporarily unavailable.";
      commands = null;
    }
  }
  if (!commands || commands.length === 0) {
    commands = parseCommand(input);
    engine = "parser";
  }
  if (!commands) {
    return Response.json({
      engine,
      results: [{ ok: false, text: `I didn't catch that. ${aiAvailable() ? "" : `(${aiDownReason || "AI is off"} Quick commands still work.) `}Try:\n${HELP_TEXT}` }],
    });
  }

  const results = await executeCommands(commands, me);
  if (commands.some((c) => c.type !== "say" && c.type !== "navigate")) {
    revalidatePath("/", "layout");
    await broadcastChange();
  }
  return Response.json({ engine, results });
}
