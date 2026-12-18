import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { db } from "./db";
import { getHouse, getSettings, houseHealth } from "./data";
import { isOverdue, questXp, type Resident } from "./game";

/**
 * Home screen widgets (iPhone + Android) refresh on their own, outside the app's web view,
 * so they carry a separate read-only token. It can only read this snapshot: getMe() refuses
 * any token with a scope, so it can never sign anyone in.
 */
const WIDGET_TTL = 60 * 60 * 24 * 30; // 30 days; re-issued every time the app syncs
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET ?? "");

export async function widgetToken(residentId: string) {
  return new SignJWT({ sub: residentId, scope: "widget" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${WIDGET_TTL}s`)
    .sign(key());
}

export async function residentFromWidgetToken(token: string): Promise<Resident | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (payload.scope !== "widget" || typeof payload.sub !== "string") return null;
    const { data } = await db()
      .from("residents")
      .select("id,name,handle,role,weekly_commitment_hours,active")
      .eq("id", payload.sub)
      .maybeSingle();
    if (!data?.active) return null;
    return { ...data, weekly_commitment_hours: Number(data.weekly_commitment_hours) } as Resident;
  } catch {
    return null;
  }
}

export type WidgetSnapshot = {
  v: 1;
  house: string;
  name: string;
  minutes: number;
  target: number;
  next: { id: string; title: string; due: string | null; mine: boolean; late: boolean } | null;
  beastHp: number;
  health: number;
  open: number;
  at: number;
};

export async function widgetSnapshot(me: Pick<Resident, "id" | "name" | "weekly_commitment_hours">): Promise<WidgetSnapshot> {
  const settings = await getSettings(); // first: it sets the house clock the snapshot uses
  const h = await getHouse();
  const open = h.quests.filter((q) => q.status !== "done");
  const byDue = (a: { due_date: string | null }, b: { due_date: string | null }) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
  const mine = open.filter((q) => q.assignee_id === me.id).sort(byDue);
  const grabs = open.filter((q) => !q.assignee_id).sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || byDue(a, b));
  const n = mine[0] ?? grabs[0] ?? null;
  return {
    v: 1,
    house: settings?.house_name ?? "The Artist House",
    name: me.name.split(" ")[0],
    minutes: h.stats.get(me.id)?.minutesThisWeek ?? 0,
    target: me.weekly_commitment_hours * 60,
    next: n ? { id: n.id, title: n.title.slice(0, 90), due: n.due_date, mine: n.assignee_id === me.id, late: isOverdue(n) } : null,
    beastHp: open.filter((q) => q.priority === "urgent" || isOverdue(q)).reduce((s, q) => s + questXp(q), 0),
    health: houseHealth(h).health,
    open: open.length,
    at: Date.now(),
  };
}
