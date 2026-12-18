import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { cache } from "react";
import { db } from "./db";
import type { Resident } from "./game";
import { getSettings } from "./data";

export const SESSION_COOKIE = "ah_session";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 days

const key = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET missing or too short");
  return new TextEncoder().encode(s);
};

export async function createSession(residentId: string) {
  const token = await new SignJWT({ sub: residentId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The resident id in the session cookie — also for people still waiting on a host. */
export const getSessionId = cache(async (): Promise<string | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    // Scoped tokens (e.g. the read-only home screen widget token) are never a login.
    return payload.sub && !payload.scope ? payload.sub : null;
  } catch {
    return null;
  }
});

/** Someone who asked to move in and is waiting on (or was turned down by) a host. */
export const getApplicant = cache(async () => {
  const id = await getSessionId();
  if (!id) return null;
  const { data } = await db()
    .from("residents")
    .select("id,name,handle,status,practice,avatar_style,avatar_seed,avatar_bg,application,applied_at,decline_note,active")
    .eq("id", id)
    .maybeSingle();
  return data;
});

export const getMe = cache(async (): Promise<Resident | null> => {
  const sub = await getSessionId();
  if (!sub) return null;
  const payload = { sub };
  try {
    // Settings load alongside (cached per request): they set the house clock for everything after.
    const [{ data }] = await Promise.all([
      db()
        .from("residents")
        .select("id,name,handle,role,avatar_style,avatar_seed,avatar_bg,bio,practice,room,weekly_commitment_hours,active,created_at,titles,notify,chat_seen_at,status,rules_version,unit_id")
        .eq("id", payload.sub)
        .maybeSingle(),
      getSettings(),
    ]);
    if (!data || !data.active || data.status !== "member") return null;
    return { ...data, titles: data.titles ?? [], weekly_commitment_hours: Number(data.weekly_commitment_hours) } as Resident;
  } catch {
    return null;
  }
});

export async function requireMe() {
  const me = await getMe();
  if (!me) {
    // Asked to move in but not approved yet → the waiting room, not the login screen.
    const a = await getApplicant();
    redirect(a && a.status !== "member" ? "/welcome" : "/login");
  }
  return me;
}

export { can, capsOf } from "./roles";
