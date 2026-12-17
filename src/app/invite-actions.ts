"use server";

import { headers } from "next/headers";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getSettings, logActivity } from "@/lib/data";
import { requireMe, can } from "@/lib/session";
import { makeInviteToken } from "@/lib/invite";

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "artist-house-work-exchange.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** A join link + QR, valid for 1 or 7 days. Only people who can manage residents hand these out. */
export async function makeInvite(days: number): Promise<{ ok: true; url: string; svg: string; expires: number } | { ok: false; error: string }> {
  const me = await requireMe();
  if (!can(me, "people")) return { ok: false, error: "Only admins, the owner or the community leader can invite people." };
  const s = await getSettings();
  if (!s) return { ok: false, error: "House not set up." };
  const d = days === 7 ? 7 : 1;
  const token = await makeInviteToken(s.invite_version ?? 1, d, me.name.split(" ")[0]);
  const url = `${await origin()}/join?t=${token}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b0a12", light: "#ffffff" } });
  return { ok: true, url, svg, expires: Date.now() + d * 86400_000 };
}

/** Cancel every invite link and QR handed out so far. */
export async function cancelInvites() {
  const me = await requireMe();
  if (!can(me, "people")) return { error: "Not allowed." };
  const s = await getSettings();
  await db().from("house_settings").update({ invite_version: (s?.invite_version ?? 1) + 1 }).eq("id", 1);
  await logActivity(me.id, "invites", `${me.name} cancelled all open invite links 🔒`);
  return { ok: "All earlier invite links and QR codes stopped working." };
}
