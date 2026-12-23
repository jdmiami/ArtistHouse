// Shared, pure game rules. Everything here is shown to residents on /how — no hidden scoring.

export type Role = "admin" | "steward" | "resident";
export type QuestStatus = "todo" | "doing" | "review" | "done";
export type Priority = "low" | "normal" | "high" | "urgent";
export type Category = "maintenance" | "repair" | "cleaning" | "garden" | "project" | "errand" | "admin";
export type Recurrence = "none" | "daily" | "weekly" | "biweekly" | "monthly";

export type Resident = {
  id: string;
  name: string;
  handle: string;
  role: Role;
  avatar_style: string;
  avatar_seed: string;
  avatar_bg: string;
  bio: string | null;
  practice: string | null;
  room: string | null;
  weekly_commitment_hours: number;
  active: boolean;
  created_at: string;
  titles: string[];
  /** The spot they live in (units table). */
  unit_id?: string | null;
  /** Only loaded for the signed-in person. */
  notify?: string[];
  /** Only loaded for the signed-in person: when they last opened the house chat. */
  chat_seen_at?: string;
  /** Only loaded for the signed-in person: the commandments version they last agreed to. */
  rules_version?: number;
};

export type Quest = {
  id: string;
  title: string;
  description: string | null;
  zone: string;
  category: Category;
  priority: Priority;
  status: QuestStatus;
  points: number;
  est_minutes: number;
  assignee_id: string | null;
  project_id: string | null;
  due_date: string | null;
  recurrence: Recurrence;
  created_by: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  completed_by: string | null;
  verified_by: string | null;
};

export type Project = {
  id: string;
  title: string;
  description: string | null;
  emoji: string;
  color: string;
  status: "idea" | "active" | "paused" | "done";
  lead_id: string | null;
  due_date: string | null;
  created_by: string | null;
  created_at: string;
  parent_id: string | null;
  kind: "project" | "upgrade";
};

export type WorkLog = {
  id: string;
  resident_id: string;
  quest_id: string | null;
  minutes: number;
  note: string | null;
  work_date: string;
  verified_by: string | null;
  created_at: string;
  kind: "exchange" | "free";
};

export type Perk = {
  id: string;
  title: string;
  description: string | null;
  emoji: string;
  est_cost: number | null;
  status: "voting" | "bought" | "installed" | "declined";
  free_hours_each: number;
  project_id: string | null;
  created_by: string | null;
  created_at: string;
  decided_at: string | null;
};
export type PerkVote = { perk_id: string; resident_id: string; created_at: string };
export type QuestPhoto = { id: string; quest_id: string; author_id: string | null; kind: "before" | "after"; width: number | null; height: number | null; created_at: string };

export type Kudos = { id: string; from_id: string | null; to_id: string; note: string | null; created_at: string };

export type Activity = {
  id: number;
  actor_id: string | null;
  verb: string;
  summary: string;
  link: string | null;
  created_at: string;
};

// The house map. x/y/w/h are grid cells on a 6x4 board — the "game field".
export const ZONES = [
  { id: "kitchen", name: "Kitchen", short: "Kitchen", emoji: "🍳", x: 0, y: 0, w: 2, h: 1 },
  { id: "common", name: "Living Room", short: "Living", emoji: "🛋️", x: 2, y: 0, w: 2, h: 2 },
  { id: "studio", name: "Studios", short: "Studios", emoji: "🎨", x: 4, y: 0, w: 2, h: 2 },
  { id: "bathrooms", name: "Bathrooms", short: "Bath", emoji: "🛁", x: 0, y: 1, w: 1, h: 1 },
  { id: "laundry", name: "Laundry", short: "Wash", emoji: "🧺", x: 1, y: 1, w: 1, h: 1 },
  { id: "workshop", name: "Workshop", short: "Workshop", emoji: "🔧", x: 0, y: 2, w: 2, h: 1 },
  { id: "bedrooms", name: "Bedrooms", short: "Rooms", emoji: "🛏️", x: 2, y: 2, w: 2, h: 1 },
  { id: "gallery", name: "Gallery", short: "Gallery", emoji: "🖼️", x: 4, y: 2, w: 2, h: 1 },
  { id: "garden", name: "Garden", short: "Garden", emoji: "🌿", x: 0, y: 3, w: 3, h: 1 },
  { id: "exterior", name: "Exterior & Roof", short: "Roof", emoji: "🏠", x: 3, y: 3, w: 2, h: 1 },
  { id: "admin", name: "Office", short: "Office", emoji: "📋", x: 5, y: 3, w: 1, h: 1 },
] as const;
export type ZoneId = (typeof ZONES)[number]["id"];
export const zoneById = (id: string) => ZONES.find((z) => z.id === id) ?? ZONES[1];

export const CATEGORIES: { id: Category; label: string; emoji: string }[] = [
  { id: "maintenance", label: "Maintenance", emoji: "🛠️" },
  { id: "repair", label: "Repair", emoji: "🔩" },
  { id: "cleaning", label: "Cleaning", emoji: "🧽" },
  { id: "garden", label: "Garden", emoji: "🌱" },
  { id: "project", label: "Project", emoji: "🚀" },
  { id: "errand", label: "Errand", emoji: "🛒" },
  { id: "admin", label: "Admin", emoji: "📋" },
];
export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

export const PRIORITIES: { id: Priority; label: string; color: string; bonus: number }[] = [
  { id: "low", label: "Low", color: "#a59c8d", bonus: 0 },
  { id: "normal", label: "Normal", color: "#62c3bb", bonus: 0 },
  { id: "high", label: "High", color: "#f2b84a", bonus: 5 },
  { id: "urgent", label: "Urgent", color: "#d8434e", bonus: 10 },
];
export const priorityById = (id: string) => PRIORITIES.find((p) => p.id === id) ?? PRIORITIES[1];

export const STATUSES: { id: QuestStatus; label: string; emoji: string }[] = [
  { id: "todo", label: "Open", emoji: "📜" },
  { id: "doing", label: "In progress", emoji: "⚔️" },
  { id: "review", label: "Needs check", emoji: "🔍" },
  { id: "done", label: "Done", emoji: "🏆" },
];

export const RECURRENCES: { id: Recurrence; label: string; days: number }[] = [
  { id: "none", label: "One-off", days: 0 },
  { id: "daily", label: "Daily", days: 1 },
  { id: "weekly", label: "Weekly", days: 7 },
  { id: "biweekly", label: "Every 2 weeks", days: 14 },
  { id: "monthly", label: "Monthly", days: 30 },
];

export const AVATAR_STYLES = [
  "adventurer",
  "lorelei",
  "notionists",
  "bottts",
  "pixelArt",
  "funEmoji",
  "thumbs",
  "avataaars",
  "bigSmile",
  "micah",
  "toonHead",
  "dylan",
  "openPeeps",
] as const;
export const AVATAR_BGS = ["c6ff3d", "ff4fd8", "3df2ff", "ffb13d", "9b7bff", "ff6b4a", "2bd99f", "f5f0e6"];

// ---------- Scoring (transparent) ----------
export const XP_PER_HOUR = 10; // logged work-exchange hours
export const XP_PER_KUDOS = 5; // received thanks
export const questXp = (q: Pick<Quest, "points" | "priority">) => q.points + priorityById(q.priority).bonus;

export const LEVEL_TITLES = [
  "Newcomer",
  "Apprentice",
  "Helper",
  "Fixer",
  "Artisan",
  "Keeper",
  "Steward",
  "Master Builder",
  "House Legend",
  "Mythic",
];

// level n needs 50 * n^2 total XP (L1 = 0, L2 = 50, L3 = 200, L4 = 450 ...)
export function levelFor(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  const floor = 50 * (level - 1) ** 2;
  const next = 50 * level ** 2;
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    progress: (xp - floor) / (next - floor),
    toNext: next - xp,
    next,
  };
}

export type Stats = {
  xp: number;
  questsDone: number;
  minutesTotal: number;
  minutesThisWeek: number;
  kudosReceived: number;
  kudosGiven: number;
  byCategory: Record<string, number>;
  openAssigned: number;
  streakWeeks: number;
  /** Free work for house upgrades — tracked, rewarded with XP, never counted toward the commitment. */
  freeMinutesTotal: number;
  freeMinutesThisWeek: number;
};

export type Badge = { id: string; name: string; emoji: string; desc: string; earned: boolean };

export function badgesFor(s: Stats, commitmentHours: number): Badge[] {
  const b = (id: string, name: string, emoji: string, desc: string, earned: boolean): Badge => ({ id, name, emoji, desc, earned });
  return [
    b("first", "First Quest", "🗝️", "Complete your first quest", s.questsDone >= 1),
    b("ten", "Ten Down", "🔟", "Complete 10 quests", s.questsDone >= 10),
    b("fifty", "Pillar of the House", "🏛️", "Complete 50 quests", s.questsDone >= 50),
    b("green", "Green Thumb", "🌱", "5 garden quests", (s.byCategory.garden ?? 0) >= 5),
    b("fixer", "Fixer", "🔩", "5 repairs", (s.byCategory.repair ?? 0) >= 5),
    b("sparkle", "Sparkle Squad", "✨", "10 cleaning quests", (s.byCategory.cleaning ?? 0) >= 10),
    b("builder", "Builder", "🚀", "5 project quests", (s.byCategory.project ?? 0) >= 5),
    b("hours20", "Hour Hero", "⏳", "Log 20 hours", s.minutesTotal >= 20 * 60),
    b("hours100", "Centurion", "💯", "Log 100 hours", s.minutesTotal >= 100 * 60),
    b("week", "Week Met", "📆", "Hit your weekly commitment", s.minutesThisWeek >= commitmentHours * 60 && commitmentHours > 0),
    b("streak", "On a Roll", "🔥", "3-week commitment streak", s.streakWeeks >= 3),
    b("giver", "House Builder", "🏗️", "Give 5 free hours to house upgrades", s.freeMinutesTotal >= 5 * 60),
    b("thanks", "Thank-You Giver", "💌", "Give 5 kudos", s.kudosGiven >= 5),
    b("loved", "House Favorite", "💖", "Receive 10 kudos", s.kudosReceived >= 10),
  ];
}

// ---------- Dates ----------
// The house clock. "Today", "late" and week boundaries follow the house's time zone,
// so a quest due today isn't "late" at 8pm in the Americas. One house per deployment,
// so a module-level value is safe: the server sets it from house_settings, the client from the layout.
let HOUSE_TZ = "UTC";
export const isTimeZone = (tz: unknown): tz is string => {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
export const setHouseTimeZone = (tz: unknown) => {
  if (isTimeZone(tz)) HOUSE_TZ = tz;
};
export const houseTimeZone = () => HOUSE_TZ;
export const todayISO = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: HOUSE_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/** Hour of day (0–23) on the house clock. */
export const houseHour = (now = new Date()) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone: HOUSE_TZ, hour: "numeric", hourCycle: "h23" }).format(now));

export function weekStart(d = new Date(todayISO() + "T00:00:00Z")) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (x.getUTCDay() + 6) % 7; // Monday = 0
  x.setUTCDate(x.getUTCDate() - day);
  return x;
}
export const weekStartISO = (d?: Date) => weekStart(d).toISOString().slice(0, 10);

export function addDaysISO(iso: string, days: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isOverdue(q: Pick<Quest, "due_date" | "status">) {
  return !!q.due_date && q.status !== "done" && q.due_date < todayISO();
}

export function relDue(iso: string | null) {
  if (!iso) return null;
  const diff = Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(todayISO() + "T00:00:00Z")) / 86400000);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  if (diff < 0) return `${-diff}d late`;
  if (diff < 7) return `in ${diff}d`;
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const fmtHours = (minutes: number) => {
  const h = minutes / 60;
  return h % 1 === 0 ? `${h}h` : `${h.toFixed(1)}h`;
};

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24) || "resident";
