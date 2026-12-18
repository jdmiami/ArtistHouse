// The house commandments: stored as plain text the page manager can edit, parsed into cards.
// Pure and shared by server and client.

export type Point = { text: string; sub: string[] };
export type Tool = "art" | "trace" | "cool" | "conflict" | "guests" | "parking" | null;
export type Commandment = { n: number; title: string; emoji: string; points: Point[]; tool: Tool };

/**
 * Format: "# Title | emoji" starts a commandment, "- " is a point, two-space "  - " is a sub-point,
 * a line starting with "~" is the closing line.
 */
export const DEFAULT_COMMANDMENTS = `# Must Be Active In Your Art | 🎨
- It's not enough to say you're an artist, everyone here must be active in your art
- Mandatory participation in the Artist Residency Program
  - Meeting Wednesdays @ 8pm–12am for goal setting + show & tell on previous week's progress / results

# Leave No Trace | 🍃
- Personal items go in your personal areas, all else is common space
- Leave each common space clean and fully reset after yourself
  - If someone didn't, it's ok to clean even if not your trace
- Don't move to the next room until you fully reset that space
- Leave No Trace includes "finish what you start"
  - Set alarms for laundry
  - Cooking / clean up after you eat

# Be Cool Policy | 😎
- Be easy to talk with, and try to say yes to things if it's not too out of your way
- Always use NVC (Non-Violent Communication) with each other: no raising voice, accusing, cursing, anger, etc.
  - Search NVC on YouTube if you've never heard of this concept

# Conflict Resolution | 🕊️
- No calling the cops to this house
- If you cannot resolve an issue directly with each other, pause, turn around + walk away, then schedule a mediated conversation with community founder Marik

# Guest Policy | 🚪
- Every guest must have a host
- Hosts are fully accountable for their guests

# Parking | 🚗
- Don't block any driveways; don't block any cars
- Park smart, the driveway can fit 6 cars without anyone getting blocked
- Additional parking on the grass in front / street

~ THANK YOU 🖤 I LOVE YOU ~`;

const TOOL_HINTS: [Exclude<Tool, null>, RegExp][] = [
  ["art", /\bart\b|residen|creat|studio/i],
  ["trace", /trace|clean|tidy|reset/i],
  ["cool", /cool|nvc|communicat|kind|respect/i],
  ["conflict", /conflict|mediat|disput/i],
  ["guests", /guest|visitor/i],
  ["parking", /park|car|driveway/i],
];
const DEFAULT_EMOJI = ["🎨", "🍃", "😎", "🕊️", "🚪", "🚗", "✨", "🌀", "🔥", "🌙"];

export function parseCommandments(src: string | null | undefined): { list: Commandment[]; closing: string | null } {
  const text = (src ?? "").trim() || DEFAULT_COMMANDMENTS;
  const list: Commandment[] = [];
  let closing: string | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) continue;
    if (line.startsWith("#")) {
      const [title, emoji] = line.replace(/^#+\s*/, "").split("|").map((s) => s.trim());
      list.push({ n: list.length + 1, title: title || `Commandment ${list.length + 1}`, emoji: emoji || DEFAULT_EMOJI[list.length % DEFAULT_EMOJI.length], points: [], tool: null });
    } else if (line.trim().startsWith("~")) {
      closing = line.trim();
    } else if (list.length) {
      const cur = list[list.length - 1];
      const isSub = /^\s{2,}[-*•]/.test(line) || /^\s*[○◦]/.test(line);
      const body = line.replace(/^\s*([-*•○◦]|\d+[.)])\s*/, "").trim();
      if (!body) continue;
      if (isSub && cur.points.length) cur.points[cur.points.length - 1].sub.push(body);
      else cur.points.push({ text: body, sub: [] });
    }
  }
  // Each commandment gets the app tool that matches its words; each tool is used once.
  const used = new Set<Tool>();
  for (const c of list) {
    const words = `${c.title} ${c.points.map((p) => p.text).join(" ")}`;
    const hit = TOOL_HINTS.find(([t, re]) => !used.has(t) && re.test(c.title)) ?? TOOL_HINTS.find(([t, re]) => !used.has(t) && re.test(words));
    if (hit) {
      c.tool = hit[0];
      used.add(hit[0]);
    }
  }
  return { list, closing };
}

export const TOOL_LINK: Record<Exclude<Tool, null>, { href: string; label: string }> = {
  art: { href: "/residency", label: "Residency night & my goal" },
  trace: { href: "/how#trace", label: "Report a trace · laundry alarm" },
  cool: { href: "/how#cool", label: "NVC in 4 steps" },
  conflict: { href: "/how#conflict", label: "Ask for mediation" },
  guests: { href: "/guests", label: "Guest book" },
  parking: { href: "/parking", label: "Parking board" },
};

// ---------- Residency night ----------

export const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const fmtClock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const hh = h % 24;
  const label = hh === 0 ? (h === 24 ? "midnight" : "12") : String(hh > 12 ? hh - 12 : hh);
  if (label === "midnight") return label;
  return `${label}${m ? `:${String(m).padStart(2, "0")}` : ""}${hh >= 12 ? "pm" : "am"}`;
};

export type ResidencySettings = { residency_dow?: number | null; residency_start?: string | null; residency_end?: string | null };
export const residencyLabel = (s: ResidencySettings) =>
  `${DOW[s.residency_dow ?? 3]}s · ${fmtClock(s.residency_start ?? "20:00")}–${fmtClock(s.residency_end ?? "24:00")}`;

/** Parts of a date in the house time zone. */
function zoned(d: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, dow, minutes: Number(p.hour) * 60 + Number(p.minute) };
}
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Offset (ms) of a time zone from UTC at a given moment. */
function tzOffset(at: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at.getTime() / 1000) * 1000;
}
/** A wall-clock time on a date in the house time zone, as an instant. */
function instant(dateISO: string, minutes: number, tz: string) {
  const guess = Date.UTC(+dateISO.slice(0, 4), +dateISO.slice(5, 7) - 1, +dateISO.slice(8, 10)) + minutes * 60_000;
  return new Date(guess - tzOffset(new Date(guess), tz));
}

/**
 * The residency night that's on now, or the next one. `week` (the date it starts on) keys goals and check-ins:
 * a goal set at a night is shown and told at the next one.
 */
export function residencyNight(s: ResidencySettings, tz: string, now = new Date()) {
  const dow = s.residency_dow ?? 3;
  const start = toMin(s.residency_start ?? "20:00");
  let end = toMin(s.residency_end ?? "24:00");
  if (end <= start) end += 24 * 60;
  const z = zoned(now, tz);
  // Still inside last night's session past midnight?
  const yest = addDays(z.date, -1);
  const yDow = (z.dow + 6) % 7;
  if (yDow === dow && end > 24 * 60 && z.minutes < end - 24 * 60) {
    return { week: yest, startsAt: instant(yest, start, tz), endsAt: instant(yest, end, tz), live: true };
  }
  let diff = (dow - z.dow + 7) % 7;
  if (diff === 0 && z.minutes >= end) diff = 7;
  const day = addDays(z.date, diff);
  const startsAt = instant(day, start, tz);
  const endsAt = instant(day, end, tz);
  return { week: day, startsAt, endsAt, live: now >= startsAt && now < endsAt };
}
export const previousNight = (week: string) => addDays(week, -7);

// ---------- Parking ----------
export type Spot = string; // d1..dN, grass, street
export const spotLabel = (s: Spot) => (s === "grass" ? "Grass in front" : s === "street" ? "Street" : `Driveway ${s.slice(1)}`);

// ---------- Be Cool: a gentle check before sending something that may land hard ----------
const HARSH = /\b(f+u+c+k\w*|shit\w*|bitch\w*|asshole|dumb\w*|stupid|idiot\w*|moron|wtf|stfu|shut up|hate you|you always|you never|disgusting|pathetic|lazy|useless|ridiculous|what the hell|damn you)\b/i;
export function needsCoolCheck(text: string) {
  const t = text.trim();
  if (!t) return false;
  if (HARSH.test(t)) return true;
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 10 && letters === letters.toUpperCase()) return true; // shouting
  if (/[!?]{3,}/.test(t)) return true;
  return false;
}
export const NVC_STEPS = [
  { k: "Observe", e: "👀", hint: "What happened, without judging", ex: "When I see dishes in the sink overnight…" },
  { k: "Feel", e: "💗", hint: "How it lands for you", ex: "…I feel frustrated…" },
  { k: "Need", e: "🌱", hint: "The need underneath", ex: "…because I need the kitchen ready when I cook…" },
  { k: "Request", e: "🤝", hint: "A clear, doable ask", ex: "…would you rinse them before bed?" },
];
