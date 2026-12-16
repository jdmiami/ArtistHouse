// Offline command parser — free, instant, works with zero AI. The LLM is only a bonus on top.
import { addDaysISO, todayISO, ZONES } from "./game";
import type { Command } from "./commands";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function parseDate(s: string): string | undefined {
  const t = s.trim().toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  if (t === "today" || t === "tonight") return todayISO();
  if (t === "tomorrow") return addDaysISO(todayISO(), 1);
  if (t === "next week") return addDaysISO(todayISO(), 7);
  const inDays = t.match(/^in (\d+) days?$/);
  if (inDays) return addDaysISO(todayISO(), Number(inDays[1]));
  const d = DAYS.findIndex((x) => t === x || t === x.slice(0, 3) || t === `next ${x}`);
  if (d >= 0) {
    const now = new Date();
    let diff = (d - now.getUTCDay() + 7) % 7;
    if (diff === 0) diff = 7;
    return addDaysISO(todayISO(), diff);
  }
  const md = t.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (md) {
    const y = new Date().getUTCFullYear();
    return `${y}-${md[1].padStart(2, "0")}-${md[2].padStart(2, "0")}`;
  }
  return undefined;
}

function parseDuration(s: string): number | undefined {
  const m = s.match(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minutes)\b/i);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return /^h/i.test(m[2]) ? Math.round(n * 60) : Math.round(n);
}

const PAGES: Record<string, string> = {
  home: "/", hub: "/", dashboard: "/", quests: "/quests", tasks: "/quests", board: "/quests",
  projects: "/projects", residents: "/residents", people: "/residents", exchange: "/exchange",
  hours: "/exchange", ledger: "/exchange", rules: "/how", how: "/how", help: "/how", me: "/me", profile: "/me",
};

export const HELP_TEXT = [
  "add fix leaky faucet in kitchen for @maya urgent 20pts due friday weekly",
  "add repaint gallery wall project Mural Refresh auto",
  "done take out trash",
  "claim water the garden",
  "assign mop studio floor to sam",
  "log 2h garden weeding",
  "new project Rooftop Garden",
  "thanks @lee for fixing the sink",
  "go to exchange",
].join("\n");

/** Returns commands, or null if the text doesn't look like a known command. */
export function parseCommand(input: string): Command[] | null {
  const text = input.trim().replace(/^\//, "");
  if (!text) return null;
  const lower = text.toLowerCase();

  if (/^(help|\?|commands)$/.test(lower)) return [{ type: "say", text: `Try:\n${HELP_TEXT}` }];

  // navigation
  const nav = lower.match(/^(?:go to|goto|open|show)\s+(?:the\s+)?(\w+)/);
  if (nav && PAGES[nav[1]]) return [{ type: "navigate", path: PAGES[nav[1]] }];

  // new project
  const proj = text.match(/^(?:new|add|create|start)\s+project\s*:?\s+(.+)$/i);
  if (proj) {
    let title = proj[1];
    let lead: string | undefined;
    const lm = title.match(/\s+(?:led by|lead)\s+@?([\w-]+(?: [\w-]+)?)\s*$/i);
    if (lm) {
      lead = lm[1];
      title = title.slice(0, lm.index);
    }
    return [{ type: "add_project", title: title.trim(), lead }];
  }

  // complete
  const done = text.match(/^(?:done|complete|completed|finish|finished|did)\s*:?\s+(.+)$/i);
  if (done) return [{ type: "complete_quest", quest: done[1] }];

  // claim
  const claim = text.match(/^(?:claim|take|start|grab|i'?ll do|i will do)\s*:?\s+(.+)$/i);
  if (claim) return [{ type: "claim_quest", quest: claim[1] }];

  // assign X to Y
  const assign = text.match(/^assign\s+(.+?)\s+to\s+@?(.+)$/i);
  if (assign) return [{ type: "update_quest", quest: assign[1], assignee: assign[2] }];

  // kudos
  const kudos = text.match(/^(?:thanks|thank you|thank|kudos(?: to)?|shoutout(?: to)?)\s+@?([\w-]+)(?:\s+(?:for\s+)?(.+))?$/i);
  if (kudos) return [{ type: "kudos", to: kudos[1], note: kudos[2]?.trim() }];

  // log hours
  if (/^(log|i worked|worked|tracked?)\b/i.test(text)) {
    const minutes = parseDuration(text);
    if (minutes) {
      const note = text
        .replace(/^(log|i worked|worked|tracked?)\s*/i, "")
        .replace(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minutes)\b/i, "")
        .replace(/^\s*(on|for|doing)\s+/i, "")
        .trim();
      const dm = note.match(/\s+(yesterday|today)$/i);
      return [{
        type: "log_hours",
        minutes,
        note: (dm ? note.slice(0, dm.index) : note) || undefined,
        date: dm ? (dm[1].toLowerCase() === "yesterday" ? addDaysISO(todayISO(), -1) : todayISO()) : undefined,
      }];
    }
  }

  // add quest
  const add = text.match(/^(?:add|new|create|post|todo)\s+(?:quest|task|chore)?\s*:?\s*(.+)$/i);
  if (add) {
    let rest = add[1];
    const cmd: Extract<Command, { type: "add_quest" }> = { type: "add_quest", title: "" };
    const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
      const m = rest.match(re);
      if (m) {
        fn(m);
        rest = (rest.slice(0, m.index) + " " + rest.slice((m.index ?? 0) + m[0].length)).replace(/\s+/g, " ").trim();
      }
    };
    take(/\bdue\s+(today|tonight|tomorrow|next week|in \d+ days?|(?:next )?(?:sun|mon|tue|wed|thu|fri|sat)\w*|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2})\b/i, (m) => (cmd.due = parseDate(m[1])));
    take(/\b(\d{1,3})\s*(?:pts|points|xp)\b/i, (m) => (cmd.points = Number(m[1])));
    take(/\b(urgent|asap|high|low)(?:\s+priority)?\b/i, (m) => (cmd.priority = m[1].toLowerCase() === "asap" ? "urgent" : m[1].toLowerCase()));
    take(/\b(daily|weekly|biweekly|monthly|every day|every week|every month)\b/i, (m) => {
      const v = m[1].toLowerCase();
      cmd.recurrence = v.startsWith("every ") ? ({ day: "daily", week: "weekly", month: "monthly" } as Record<string, string>)[v.slice(6)] : v;
    });
    take(/\b(?:est(?:imated)?|takes?)\s+(\d+(?:\.\d+)?\s*(?:h|hr|hrs|hours?|m|min|mins|minutes))\b/i, (m) => (cmd.est_minutes = parseDuration(m[1])));
    take(/\bproject\s+(.+?)(?=\s+(?:for|to|in)\s|$)/i, (m) => (cmd.project = m[1]));
    take(/\b(?:for|to)\s+@?(me|auto|anyone|[\w-]+)\b/i, (m) => (cmd.assignee = m[1].toLowerCase() === "anyone" ? "auto" : m[1]));
    take(/(?:^|\s)@([\w-]+)/, (m) => (cmd.assignee = m[1]));
    take(/\bauto\b/i, () => (cmd.assignee = "auto"));
    for (const z of ZONES) {
      const re = new RegExp(`\\b(?:in|at|on)\\s+(?:the\\s+)?(${z.id}|${z.name.split(" ")[0]})\\b`, "i");
      if (re.test(rest)) {
        cmd.zone = z.id;
        take(re, () => {});
        break;
      }
    }
    if (!cmd.zone) {
      const lr = rest.toLowerCase();
      cmd.zone = ZONES.find((z) => lr.includes(z.id) || lr.includes(z.name.toLowerCase().split(" ")[0]))?.id;
    }
    const lr = rest.toLowerCase();
    cmd.category = /fix|repair|broken|leak|replace|patch/.test(lr)
      ? "repair"
      : /clean|mop|wipe|dust|vacuum|scrub|trash|dishes/.test(lr)
        ? "cleaning"
        : /garden|plant|water|weed|compost|mow/.test(lr)
          ? "garden"
          : /buy|pick up|order|shop/.test(lr)
            ? "errand"
            : cmd.project
              ? "project"
              : "maintenance";
    cmd.title = rest.replace(/^[,:\- ]+|[,:\- ]+$/g, "");
    if (!cmd.title) return null;
    cmd.title = cmd.title[0].toUpperCase() + cmd.title.slice(1);
    return [cmd];
  }
  return null;
}
