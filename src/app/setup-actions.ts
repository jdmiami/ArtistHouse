"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSettings, getUnits, logActivity } from "@/lib/data";
import { requireMe } from "@/lib/session";
import { UNIT_KINDS } from "@/lib/housing";
import { addDaysISO, AVATAR_BGS, AVATAR_STYLES, todayISO } from "@/lib/game";
import { changed, isUuid, str } from "@/lib/form";
import { SETUP_STEPS, setupIndex, STARTER_QUESTS } from "@/lib/setup";

type R = { ok?: string; error?: string };
const NOT_HOST = { error: "Only the host can set up the house." };
const TRY_AGAIN = { error: "Couldn't save that. Try again." };
const pick = <T extends string>(v: string, list: readonly T[], d: string) => ((list as readonly string[]).includes(v) ? v : d);

async function host() {
  const me = await requireMe();
  return me.role === "admin" ? me : null;
}

/** Remember how far the host got, so they can close the app and carry on. Never moves backwards. */
export async function reachSetupStep(step: string): Promise<R> {
  if (!(await host())) return NOT_HOST;
  const s = await getSettings();
  if (!s?.setup_step || setupIndex(step) <= setupIndex(s.setup_step)) return { ok: "" };
  const { error } = await db().from("house_settings").update({ setup_step: SETUP_STEPS[setupIndex(step)].id }).eq("id", 1).not("setup_step", "is", null);
  if (error) return TRY_AGAIN;
  await changed();
  return { ok: "" };
}

export async function finishSetup() {
  if (!(await host())) return NOT_HOST;
  const { error } = await db().from("house_settings").update({ setup_step: null }).eq("id", 1);
  if (error) return TRY_AGAIN;
  await changed();
  redirect("/");
}

export async function saveSetupLook(f: FormData): Promise<R> {
  const me = await host();
  if (!me) return NOT_HOST;
  const { error } = await db()
    .from("residents")
    .update({
      avatar_style: pick(str(f, "avatar_style"), AVATAR_STYLES, me.avatar_style),
      avatar_seed: str(f, "avatar_seed", 64) || me.avatar_seed,
      avatar_bg: pick(str(f, "avatar_bg"), AVATAR_BGS, me.avatar_bg),
    })
    .eq("id", me.id);
  if (error) return TRY_AGAIN;
  await changed();
  return { ok: "" };
}

export type SpotDraft = { id: string; name: string; kind: string; price: number; deposit: number | null };

/** The whole housing board in one go, plus where the host lives and whether they pay for it. Safe to send twice. */
export async function saveSetupSpots(spots: SpotDraft[], mine: string | null, iPay: boolean): Promise<R> {
  const me = await host();
  if (!me) return NOT_HOST;
  if (!Array.isArray(spots) || spots.length > 100) return { error: "That's too many spots." };
  const money = (n: unknown) => Math.max(0, Math.min(100000, Math.round(Number(n) || 0)));
  if (spots.some((s) => !isUuid(String(s?.id)))) return TRY_AGAIN;
  const before = await getUnits();
  const rows = spots.map((s, i) => ({
      id: s.id,
      name: String(s.name ?? "").trim().slice(0, 60),
      kind: pick(String(s.kind), UNIT_KINDS.map((k) => k.id), "other"),
      price_month: money(s.price),
      deposit: s.deposit === null ? null : money(s.deposit),
      sort: before.find((u) => u.id === s.id)?.sort ?? 100 + i,
    }));
  if (rows.some((r) => !r.name)) return { error: "Every spot needs a name." };
  const sb = db();
  if (rows.length) {
    const { error } = await sb.from("units").upsert(rows, { onConflict: "id" });
    if (error) return TRY_AGAIN;
  }
  const gone = before.filter((u) => !rows.some((r) => r.id === u.id)).map((u) => u.id);
  if (gone.length) {
    const { error } = await sb.from("units").delete().in("id", gone);
    if (error) return TRY_AGAIN;
  }
  const home = rows.find((r) => r.id === mine) ?? null;
  // A host who lives there for free gets $0 rent, so the house never bills them by accident.
  const { error } = await sb.from("residents").update({ unit_id: home?.id ?? null, room: home?.name ?? null, rent_override: home && !iPay ? 0 : null }).eq("id", me.id);
  if (error) return TRY_AGAIN;
  await changed();
  return { ok: "" };
}

/** Put the chosen starter quests on the board. Ones already there are left alone. */
export async function addStarterQuests(titles: string[]): Promise<R> {
  const me = await host();
  if (!me) return NOT_HOST;
  const wanted = STARTER_QUESTS.filter((q) => Array.isArray(titles) && titles.includes(q.title));
  if (!wanted.length) return { ok: "" };
  const sb = db();
  const { data: have, error: readError } = await sb.from("quests").select("title").in("title", wanted.map((q) => q.title));
  if (readError) return TRY_AGAIN;
  const fresh = wanted.filter((q) => !(have ?? []).some((h) => h.title === q.title));
  if (!fresh.length) return { ok: "" };
  const { error } = await sb.from("quests").insert(fresh.map((q, i) => ({ priority: "normal", ...q, created_by: me.id, due_date: addDaysISO(todayISO(), (i % 6) + 1) })));
  if (error) return TRY_AGAIN;
  await logActivity(me.id, "quest", `${me.name} put the first ${fresh.length} quest${fresh.length > 1 ? "s" : ""} on the board ⚔️`, "/quests");
  await changed();
  return { ok: "" };
}
