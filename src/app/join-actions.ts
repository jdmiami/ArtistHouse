"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSettings, getUnits, logActivity } from "@/lib/data";
import { hashPin, validPin } from "@/lib/pin";
import { createSession, destroySession, getApplicant, requireMe, can } from "@/lib/session";
import { notifyLater } from "@/lib/push";
import { getMessenger, getThreads } from "@/lib/messages";
import { checkInvite } from "@/lib/invite";
import { parseCommandments } from "@/lib/commandments";
import { INCOME_RANGES, UNIT_KINDS, VIBE_QUESTIONS, VIBE_SLIDERS, type Application, type Verdict } from "@/lib/housing";
import { AVATAR_BGS, AVATAR_STYLES, slugify, todayISO } from "@/lib/game";
import { changed, isUuid, num, str, type FormState } from "@/lib/form";

const oneOf = <T extends string>(v: string, list: readonly T[], d: T): T => ((list as readonly string[]).includes(v) ? (v as T) : d);
const MAX_PENDING = 30;

async function uniqueHandle(base: string) {
  const { data } = await db().from("residents").select("handle").like("handle", `${base}%`);
  const taken = new Set((data ?? []).map((r) => r.handle));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/** Hosts: everyone who can manage residents (admins, owner, community leader). */
async function hostIds() {
  const { data } = await db().from("residents").select("id,role,titles").eq("status", "member").eq("active", true);
  return (data ?? []).filter((r) => can({ role: r.role, titles: r.titles }, "people")).map((r) => r.id as string);
}

export type JoinState = (FormState & { step?: string }) | undefined;

/**
 * The last step of both join wizards. No email, no code: it waits for a host.
 * - "resident": someone who already lives here, setting up the app.
 * - "applicant": someone applying for a residency (income, artistry, vibe check).
 * Either way they get a session at once, so they land in the waiting room and can come back to it.
 */
export async function submitApplication(_: JoinState, f: FormData): Promise<JoinState> {
  const settings = await getSettings();
  if (!settings) redirect("/setup");
  if (str(f, "website", 200)) return { ok: "Thanks!" }; // honeypot: bots fill every field
  const type = str(f, "type", 20) === "applicant" ? "applicant" : "resident";

  const ticket = str(f, "invite_token", 1000);
  let invitedBy: string | null = null;
  if (ticket) {
    const c = await checkInvite(ticket);
    if (c.ok) invitedBy = c.by ?? "a host";
  }
  if (type === "applicant" && !settings.applications_open) return { error: "Applications aren't open yet — the house is still setting up. Check back soon.", step: "welcome" };

  const name = str(f, "name", 60);
  const practice = str(f, "practice", 80);
  const pin = str(f, "pin", 8);
  if (!name) return { error: "Your name is required.", step: "you" };
  if (!practice) return { error: "Tell us your art — everyone here is active in their art.", step: "you" };

  const units = await getUnits();
  const unitRaw = str(f, "unit_id", 40);
  const unit_id = type === "resident" && isUuid(unitRaw) && units.some((u) => u.id === unitRaw) ? unitRaw : null;

  const application: Application = {
    type,
    about: str(f, "about", 600) || undefined,
    links: str(f, "links", 300) || undefined,
    car: str(f, "car", 60) || undefined,
    referred_by: str(f, "referred_by", 120) || undefined,
    invited_by: invitedBy,
    accepted_version: settings.commandments_version ?? 1,
    stage: "applied",
  };
  if (type === "applicant") {
    const kinds = f.getAll("kinds").map(String).filter((k) => UNIT_KINDS.some((u) => u.id === k)) as Application["kinds"];
    if (!kinds?.length) return { error: "Pick at least one kind of spot you'd take.", step: "stay" };
    const start = str(f, "start", 7);
    const range = str(f, "income_range", 40);
    if (!INCOME_RANGES.includes(range)) return { error: "Choose your monthly income range.", step: "income" };
    const source = str(f, "income_source", 200);
    if (!source) return { error: "Say where your income comes from.", step: "income" };
    const medium = str(f, "medium", 120);
    const project = str(f, "project", 600);
    if (!project) return { error: "Tell us what you're working on.", step: "art" };
    const answers: Record<string, string> = {};
    for (const q of VIBE_QUESTIONS) {
      answers[q.id] = str(f, `vibe_${q.id}`, 600);
      if (!answers[q.id]) return { error: "Answer the three vibe check questions — short is fine.", step: "vibe" };
    }
    const sliders: Record<string, number> = {};
    for (const s of VIBE_SLIDERS) sliders[s.id] = Math.max(1, Math.min(5, Math.round(num(f, `slider_${s.id}`, 3))));
    Object.assign(application, {
      kinds,
      start: /^\d{4}-\d{2}$/.test(start) ? start : null,
      months: Math.max(1, Math.min(24, Math.round(num(f, "months", 3)))),
      income: { range, source, deposit: f.get("deposit") === "on", note: str(f, "income_note", 400) || undefined },
      artistry: { medium: medium || practice, years: str(f, "years", 20) || undefined, project, here: str(f, "here", 600) || undefined },
      vibe: { answers, sliders },
    });
  } else {
    const move = str(f, "move_in", 10);
    application.move_in = /^\d{4}-\d{2}-\d{2}$/.test(move) ? move : null;
  }

  const { list } = parseCommandments(settings.commandments);
  const accepted = f.getAll("accept").map(String);
  if (list.some((c) => !accepted.includes(String(c.n)))) return { error: `Agree to all ${list.length} commandments to move in.`, step: "rules" };
  if (!validPin(pin)) return { error: "PIN must be 4–8 digits.", step: "pin" };
  if (pin !== str(f, "pin2", 8)) return { error: "The two PINs don't match.", step: "pin" };

  const { count } = await db().from("residents").select("id", { count: "exact", head: true }).eq("status", "pending");
  if ((count ?? 0) >= MAX_PENDING) return { error: "Lots of people are waiting already. Try again in a few days, or ask a host.", step: "review" };

  const { data: me, error } = await db()
    .from("residents")
    .insert({
      name,
      handle: await uniqueHandle(slugify(name)),
      pin_hash: await hashPin(pin),
      practice,
      bio: application.about ?? null,
      unit_id,
      avatar_style: oneOf(str(f, "avatar_style"), AVATAR_STYLES, "adventurer"),
      avatar_seed: str(f, "avatar_seed", 64) || name,
      avatar_bg: oneOf(str(f, "avatar_bg"), AVATAR_BGS, "c6ff3d"),
      weekly_commitment_hours: Math.max(0, Math.min(60, num(f, "hours", 8))),
      status: "pending",
      active: false,
      application,
      applied_at: new Date().toISOString(),
      rules_version: settings.commandments_version ?? 1,
    })
    .select("id")
    .single();
  if (error) return { error: "Couldn't send that. Try again.", step: "review" };
  await createSession(me.id);
  const first = name.split(" ")[0];
  notifyLater(await hostIds(), "join", {
    title: type === "applicant" ? `📨 New residency application: ${first}` : `🏠 ${first} is setting up — approve them`,
    // Money never goes in an alert: lock screens are public.
    body: type === "applicant" ? practice : `${practice}${unit_id ? ` · ${units.find((u) => u.id === unit_id)?.name}` : ""}`,
    url: "/residents#applications",
    tag: "applications",
  });
  await changed();
  redirect("/welcome");
}

/** The applicant takes their application back (or clears a declined one). */
export async function withdrawApplication() {
  const a = await getApplicant();
  if (a && a.status !== "member") await db().from("residents").delete().eq("id", a.id);
  await destroySession();
  await changed();
  redirect("/login");
}

/** Waiting-room poll: where is my application? */
export async function applicationStatus(): Promise<string> {
  const a = await getApplicant();
  if (!a) return "gone";
  if (a.status === "member") return a.status;
  // A new private message (or reading one) refreshes the waiting room too.
  const me = await getMessenger();
  const mail = me ? (await getThreads(me)).map((t) => `${t.lastAt}${t.unread}`).join() : "";
  if (a.status !== "pending") return `${a.status}:${mail}`;
  const app = (a.application ?? {}) as Application;
  return `pending:${app.stage ?? "applied"}:${app.call_at ?? ""}:${mail}`;
}

async function loadPending(id: string) {
  const { data } = await db().from("residents").select("id,name,status,application").eq("id", id).maybeSingle();
  return data && data.status === "pending" ? (data as { id: string; name: string; status: string; application: Application | null }) : null;
}

/** Hosts score an application and move it along: reviewing → vibe check call. */
export async function reviewApplicant(id: string, patch: { income?: Verdict; artistry?: Verdict; vibe?: Verdict; notes?: string; call_at?: string | null; stage?: Application["stage"] }) {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts can review applications." };
  const a = await loadPending(id);
  if (!a) return { error: "That application isn't waiting any more." };
  const cur = (a.application ?? {}) as Application;
  const v = (x: unknown) => (x === "yes" || x === "maybe" || x === "no" ? x : undefined);
  const review: Record<string, unknown> = { by: me.name };
  for (const k of ["income", "artistry", "vibe"] as const) if (v(patch[k])) review[k] = v(patch[k]);
  if (typeof patch.notes === "string") review.notes = patch.notes.slice(0, 1000);
  const top: Partial<Application> = {};
  if (patch.call_at !== undefined) {
    const t = patch.call_at ? Date.parse(patch.call_at) : NaN;
    top.call_at = Number.isFinite(t) ? new Date(t).toISOString() : null;
    if (top.call_at) top.stage = "call";
  }
  if (patch.stage && ["applied", "review", "call", "offer"].includes(patch.stage)) top.stage = patch.stage;
  else if (!top.stage && (!cur.stage || cur.stage === "applied")) top.stage = "review";
  // Merged inside the database: two quick clicks never overwrite each other.
  const { data: merged, error } = await db().rpc("merge_application", { p_id: id, p_review: review, p_top: top });
  if (error || !merged) return { error: "That application isn't waiting any more." };
  const app = merged as Application;
  await changed();
  return { ok: app.call_at && patch.call_at ? "Vibe check call scheduled — they'll see it in their waiting room." : "Saved." };
}

/** Approve: they become a resident, in the spot the host picks. */
export async function approveApplicant(id: string, opts: { hours?: number; unit_id?: string | null; move_in?: string | null } = {}) {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts (admins, the owner or the community leader) can approve people." };
  const a = await loadPending(id);
  if (!a) return { error: "That application isn't waiting any more." };
  const units = await getUnits();
  const unit = opts.unit_id && units.find((u) => u.id === opts.unit_id);
  const app = { ...(a.application ?? {}) } as Application;
  if (opts.move_in && /^\d{4}-\d{2}-\d{2}$/.test(opts.move_in)) app.move_in = opts.move_in;
  app.stage = "offer";
  // Income was only for deciding. Decided: gone.
  delete app.income;
  if (app.review) delete app.review.income;
  const patch: Record<string, unknown> = { status: "member", active: true, decided_by: me.id, decided_at: new Date().toISOString(), created_at: new Date().toISOString(), application: app };
  if (typeof opts.hours === "number" && Number.isFinite(opts.hours)) patch.weekly_commitment_hours = Math.max(0, Math.min(60, opts.hours));
  if (opts.unit_id !== undefined) patch.unit_id = unit ? unit.id : null;
  if (unit) patch.room = unit.name;
  const moveIn = app.move_in && /^\d{4}-\d{2}-\d{2}$/.test(app.move_in) ? app.move_in : null;
  if (moveIn) patch.move_in = moveIn;
  await db().from("residents").update(patch).eq("id", id);
  const isApplicant = app.type === "applicant";
  // New residents owe a security deposit (the spot's, or one month's rent). Hosts can change or waive it on /rent.
  const deposit = unit ? (unit.deposit ?? unit.price_month) : 0;
  if (isApplicant && deposit > 0) {
    const { count } = await db().from("ledger").select("id", { count: "exact", head: true }).eq("resident_id", id).eq("kind", "deposit_due").neq("status", "void");
    if (!count) await db().from("ledger").insert({ resident_id: id, kind: "deposit_due", amount: deposit, on_date: moveIn ?? todayISO(), note: `Security deposit · ${unit ? unit.name : ""}`, created_by: me.id });
  }
  await logActivity(id, "joined", isApplicant ? `${a.name} got a residency${unit ? ` in ${unit.name}` : ""} 🎉 — welcomed by ${me.name}` : `${a.name} moved in 👋 — welcomed by ${me.name}`);
  await changed();
  return { ok: `${a.name.split(" ")[0]} is in. Their screen opens the house within a few seconds.` };
}

export async function declineApplicant(id: string, note: string) {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts can decline applications." };
  const a = await loadPending(id);
  if (!a) return { error: "That application isn't waiting any more." };
  await db()
    .from("residents")
    .update({ status: "declined", decided_by: me.id, decided_at: new Date().toISOString(), decline_note: note.trim().slice(0, 500) || null })
    .eq("id", id);
  await changed();
  return { ok: `Declined. ${a.name.split(" ")[0]} will see${note.trim() ? " your note" : " it"} next time they open the app.` };
}

/** Hosts: delete a declined application now instead of waiting for the 30 days. Everything they sent goes, private messages too. */
export async function deleteDeclined(id: string) {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts can delete applications." };
  if (!isUuid(id)) return { error: "Not found." };
  const { data, error } = await db().from("residents").delete().eq("id", id).eq("status", "declined").select("id");
  if (error || !data?.length) return { error: "That one is already gone." };
  await changed();
  return { ok: "Deleted." };
}

/** Residents agree to the current commandments (first time, or after they change). */
export async function acceptCommandments(version: number) {
  const me = await requireMe();
  const s = await getSettings();
  await db().from("residents").update({ rules_version: Math.min(version, s?.commandments_version ?? 1) }).eq("id", me.id);
  await changed();
  return { ok: true };
}

// ---------------- Housing (hosts) ----------------

export async function setApplicationsOpen(open: boolean) {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts can open or close applications." };
  await db().from("house_settings").update({ applications_open: open }).eq("id", 1);
  await logActivity(me.id, "housing", open ? `${me.name} opened residency applications 📨` : `${me.name} closed residency applications`, "/housing");
  await changed();
  return { ok: open ? "Applications are open. Share the join link." : "Applications are closed." };
}

export async function saveUnit(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts can edit housing." };
  const id = str(f, "id", 40);
  const row = {
    name: str(f, "name", 60),
    kind: oneOf(str(f, "kind"), UNIT_KINDS.map((k) => k.id), "other"),
    price_month: Math.max(0, Math.min(100000, Math.round(num(f, "price_month", 0)))),
    description: str(f, "description", 300) || null,
    available_from: /^\d{4}-\d{2}-\d{2}$/.test(str(f, "available_from", 10)) ? str(f, "available_from", 10) : null,
    deposit: str(f, "deposit", 12) === "" ? null : Math.max(0, Math.min(100000, Math.round(num(f, "deposit", 0)))),
  };
  if (!row.name) return { error: "Give the spot a name." };
  if (id && isUuid(id)) await db().from("units").update(row).eq("id", id);
  else await db().from("units").insert({ ...row, sort: 100 });
  await changed();
  return { ok: id ? "Saved." : "Spot added." };
}

export async function deleteUnit(id: string) {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Only hosts can edit housing." };
  if (!isUuid(id)) return { error: "Not found." };
  await db().from("units").delete().eq("id", id);
  await changed();
  return { ok: "Spot removed." };
}

/** Who lives where. Hosts move anyone; anyone can set their own spot once (if they have none yet). */
export async function assignUnit(residentId: string, unitId: string | null) {
  const me = await requireMe();
  const self = residentId === me.id && !me.unit_id;
  if (!can(me, "people") && !self) return { error: "Ask a host to move you." };
  if (unitId && !isUuid(unitId)) return { error: "Not found." };
  const unit = unitId ? (await getUnits()).find((u) => u.id === unitId) : null;
  await db().from("residents").update({ unit_id: unit?.id ?? null, ...(unit ? { room: unit.name } : {}) }).eq("id", residentId);
  await changed();
  return { ok: unit ? `Now in ${unit.name}.` : "Spot cleared." };
}
