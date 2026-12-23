// The house's spots and the application questions. Pure and shared by server and client.

export type UnitKind = "top_bunk" | "bottom_bunk" | "land" | "room" | "apartment" | "other";
export type Unit = {
  id: string;
  name: string;
  kind: UnitKind;
  price_month: number;
  description: string | null;
  available_from: string | null;
  sort: number;
  deposit?: number | null;
};

export const UNIT_KINDS: { id: UnitKind; label: string; emoji: string }[] = [
  { id: "top_bunk", label: "Hostel top bunk", emoji: "🛏️" },
  { id: "bottom_bunk", label: "Hostel bottom bunk", emoji: "🛌" },
  { id: "land", label: "Land space (trailer / tent)", emoji: "⛺" },
  { id: "room", label: "Main house room", emoji: "🚪" },
  { id: "apartment", label: "Independent apartment", emoji: "🏡" },
  { id: "other", label: "Other", emoji: "✨" },
];
export const kindOf = (k: string) => UNIT_KINDS.find((x) => x.id === k) ?? UNIT_KINDS[5];

export const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

type Occupant = { id: string; unit_id?: string | null; active: boolean; status?: string };

/** Who's in each spot, and when it's free: free now, opening on a date, or taken. */
export function occupancy(units: Unit[], people: Occupant[], today: string) {
  return units.map((u) => {
    const living = people.filter((p) => p.unit_id === u.id && p.active && (p.status ?? "member") === "member");
    const opening = u.available_from && u.available_from > today ? u.available_from : null;
    const free = !living.length || (!!u.available_from && u.available_from <= today);
    return { unit: u, living, free, opening: living.length ? opening : null };
  });
}

/** Group the spots by kind for applicants: "Hostel top bunk · $500/mo · 1 open". */
export function kindsOnOffer(occ: ReturnType<typeof occupancy>) {
  const out: { kind: UnitKind; label: string; emoji: string; prices: number[]; open: number; soon: string | null; total: number }[] = [];
  for (const o of occ) {
    let g = out.find((x) => x.kind === o.unit.kind);
    if (!g) {
      const k = kindOf(o.unit.kind);
      g = { kind: o.unit.kind, label: k.label, emoji: k.emoji, prices: [], open: 0, soon: null, total: 0 };
      out.push(g);
    }
    g.total++;
    if (!g.prices.includes(o.unit.price_month)) g.prices.push(o.unit.price_month);
    if (o.free) g.open++;
    else if (o.opening && (!g.soon || o.opening < g.soon)) g.soon = o.opening;
  }
  return out;
}
export const priceRange = (p: number[]) => (p.length ? (Math.min(...p) === Math.max(...p) ? usd(p[0]) : `${usd(Math.min(...p))}–${usd(Math.max(...p))}`) : "");

// ---------- Applications ----------

export const INCOME_RANGES = ["Under $1,000", "$1,000–2,000", "$2,000–3,500", "$3,500–5,000", "$5,000–8,000", "$8,000+"];
/** Upper bound of a range, for the rent-to-income hint hosts see. */
export const incomeMid = (r?: string) => ({ "Under $1,000": 800, "$1,000–2,000": 1500, "$2,000–3,500": 2750, "$3,500–5,000": 4250, "$5,000–8,000": 6500, "$8,000+": 9000 })[r ?? ""] ?? null;

export const VIBE_QUESTIONS = [
  { id: "trace", q: "What does “leave no trace” look like for you in a shared kitchen?" },
  { id: "conflict", q: "A housemate keeps playing loud music while you're working. What do you do?" },
  { id: "residency", q: "What would you bring to Wednesday residency night?" },
];
export const VIBE_SLIDERS = [
  { id: "social", left: "Quiet", right: "Social" },
  { id: "clock", left: "Early bird", right: "Night owl" },
  { id: "guests", left: "Rarely has guests", right: "Often has guests" },
];

export type Verdict = "yes" | "maybe" | "no";
export type Application = {
  type?: "resident" | "applicant";
  about?: string;
  links?: string;
  move_in?: string | null;
  car?: string;
  referred_by?: string;
  invited_by?: string | null;
  accepted_version?: number;
  // applicants
  kinds?: UnitKind[];
  start?: string | null; // YYYY-MM
  months?: number | null;
  income?: { range?: string; source?: string; deposit?: boolean; note?: string };
  artistry?: { medium?: string; years?: string; project?: string; here?: string };
  vibe?: { answers?: Record<string, string>; sliders?: Record<string, number> };
  stage?: "applied" | "review" | "call" | "offer";
  review?: { income?: Verdict; artistry?: Verdict; vibe?: Verdict; notes?: string; by?: string };
  call_at?: string | null;
};

export const STAGES = [
  { id: "applied", label: "Applied", emoji: "📨" },
  { id: "review", label: "Hosts reviewing", emoji: "👀" },
  { id: "call", label: "Vibe check call", emoji: "📞" },
  { id: "offer", label: "Move in", emoji: "🔑" },
] as const;

/** Declined applications are deleted this many days after the decision. The privacy policy says so too. */
export const DECLINED_DAYS = 30;
