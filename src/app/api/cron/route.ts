import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { sendPush } from "@/lib/push";
import { residencyNight } from "@/lib/commandments";
import { houseTimeZone } from "@/lib/game";
import { rentTick } from "@/lib/rent-server";
import { DECLINED_DAYS } from "@/lib/housing";

export const dynamic = "force-dynamic";

// Called every minute by pg_cron (pg_net) in the database. The token is generated inside the database and never leaves it
// except in this request, so there's no extra secret to manage.
async function authorized(req: Request) {
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (got.length < 32) return false;
  const { data } = await db().from("app_kv").select("value").eq("key", "cron_token").maybeSingle();
  const want = data?.value as string | undefined;
  if (!want || want.length !== got.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function POST(req: Request) {
  if (!(await authorized(req))) return new Response("no", { status: 401 });
  const sb = db();
  const out: { alarms: number; residency: boolean; rent?: string[] | null } = { alarms: 0, residency: false };

  // 0. Declined applications go after 30 days, with everything the person sent.
  await sb.from("residents").delete().eq("status", "declined").lt("decided_at", new Date(Date.now() - DECLINED_DAYS * 86_400_000).toISOString());

  // 1. Laundry / oven / custom alarms that are due.
  const { data: due } = await sb.from("alarms").select("id,resident_id,label").is("sent_at", null).lte("fire_at", new Date().toISOString()).limit(100);
  if (due?.length) {
    // Claim first so two overlapping runs never double-ping.
    const { data: claimed } = await sb.from("alarms").update({ sent_at: new Date().toISOString() }).in("id", due.map((a) => a.id)).is("sent_at", null).select("id,resident_id,label");
    for (const a of claimed ?? []) {
      await sendPush([a.resident_id], "alarm", { title: `⏰ ${a.label} is done`, body: "Finish what you start 🍃", url: "/how#trace", tag: `alarm-${a.id}` });
      out.alarms++;
    }
  }

  // 2. Residency night: one reminder about an hour before.
  const s = await getSettings();
  if (s) {
    const night = residencyNight(s, houseTimeZone());
    const until = night.startsAt.getTime() - Date.now();
    if (until > 0 && until <= 65 * 60_000 && s.last_residency_ping !== night.week) {
      const { data: won } = await sb.from("house_settings").update({ last_residency_ping: night.week }).eq("id", 1).or(`last_residency_ping.is.null,last_residency_ping.neq.${night.week}`).select("id");
      if (won?.length) {
        const { data: people } = await sb.from("residents").select("id").eq("active", true).eq("status", "member");
        await sendPush((people ?? []).map((p) => p.id), "house", { title: "🎨 Residency night in an hour", body: "Bring last week's progress for show & tell, and your next goal.", url: "/residency", tag: `residency-${night.week}` });
        out.residency = true;
      }
    }
  }
  // 3. Rent: post on the 1st, nudge before / on the due day, flag late. Each step once a month.
  try {
    const r = await rentTick();
    if (r?.length) out.rent = r;
  } catch (e) {
    console.error("rent tick", e);
  }
  return Response.json(out);
}
