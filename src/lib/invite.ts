import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { getSettings } from "./data";

/**
 * QR / link invites: a signed, expiring ticket instead of typing the house code.
 * Every ticket carries the house's invite_version; bumping it cancels all tickets already handed out.
 * The scope keeps it from ever being accepted as a login (getMe refuses scoped tokens).
 */
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET ?? "");

export async function makeInviteToken(version: number, days: number, by: string) {
  return new SignJWT({ scope: "invite", v: version, by })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${Math.round(days * 86400)}s`)
    .sign(key());
}

export type InviteCheck = { ok: true; by: string | null; exp: number } | { ok: false; reason: "expired" | "cancelled" | "invalid" };

export async function checkInvite(token: string | null | undefined): Promise<InviteCheck> {
  if (!token || token.length > 1000) return { ok: false, reason: "invalid" };
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (payload.scope !== "invite") return { ok: false, reason: "invalid" };
    const s = await getSettings();
    if (!s || Number(payload.v) !== Number(s.invite_version ?? 1)) return { ok: false, reason: "cancelled" };
    return { ok: true, by: typeof payload.by === "string" ? payload.by : null, exp: (payload.exp ?? 0) * 1000 };
  } catch (e) {
    return { ok: false, reason: (e as { code?: string })?.code === "ERR_JWT_EXPIRED" ? "expired" : "invalid" };
  }
}
