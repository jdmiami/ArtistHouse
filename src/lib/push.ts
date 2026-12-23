import "server-only";
import { createSign } from "node:crypto";
import http2 from "node:http2";
import { after } from "next/server";
import { sendNotification } from "web-push";
import { db } from "./db";

export const TOPICS = [
  { id: "assigned", label: "A quest is given to me", emoji: "🗡️" },
  { id: "perks", label: "New perks to vote on, and perks bought", emoji: "🎁" },
  { id: "hours", label: "My hours are approved", emoji: "✅" },
  { id: "kudos", label: "Someone thanks me", emoji: "💌" },
  { id: "chat", label: "Someone @mentions me or writes on my quest", emoji: "💬" },
  { id: "private", label: "A private message (never shows what it says)", emoji: "✉️" },
  { id: "house", label: "Residency night, and when someone asks me to move my car", emoji: "🎨" },
  { id: "join", label: "Hosts: someone asks to move in or asks for mediation", emoji: "🚪" },
  { id: "rent", label: "Rent reminders, and payments confirmed", emoji: "💸" },
] as const;
export type Topic = (typeof TOPICS)[number]["id"];
export type PushMessage = { title: string; body: string; url: string; tag?: string };

/** Push services that browsers actually use. Anything else is refused, so a subscription can't aim our server at an arbitrary URL. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];
export function isPushEndpoint(u: string) {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && PUSH_HOSTS.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
}

const vapid = () => {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return null;
  return { subject: process.env.VAPID_SUBJECT || "https://theartisthouse.vercel.app/support", publicKey: pub, privateKey: priv };
};

/** Native app pushes go through Firebase Cloud Messaging, which also reaches iPhones once an APNs key is added in Firebase. */
export const fcmConfigured = () => !!(process.env.FCM_PROJECT_ID && process.env.FCM_CLIENT_EMAIL && process.env.FCM_PRIVATE_KEY);

/** iPhone app pushes go straight to Apple with a .p8 APNs key (Apple Developer → Keys). */
export const apnsConfigured = () => !!(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && process.env.APNS_PRIVATE_KEY);

let apnsJwt: { value: string; exp: number } | null = null;
function apnsToken() {
  if (apnsJwt && apnsJwt.exp > Date.now()) return apnsJwt.value;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "ES256", kid: process.env.APNS_KEY_ID })}.${b64({ iss: process.env.APNS_TEAM_ID, iat: Math.floor(Date.now() / 1000) })}`;
  const sig = createSign("SHA256").update(unsigned).sign({ key: process.env.APNS_PRIVATE_KEY!.replace(/\\n/g, "\n"), dsaEncoding: "ieee-p1363" }, "base64url");
  apnsJwt = { value: `${unsigned}.${sig}`, exp: Date.now() + 40 * 60_000 }; // Apple wants a new one at most hourly
  return apnsJwt.value;
}

function sendApns(token: string, m: PushMessage): Promise<boolean> {
  const host = process.env.APNS_SANDBOX === "1" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  return new Promise((resolve) => {
    const client = http2.connect(host);
    const done = (keep: boolean) => {
      client.close();
      resolve(keep);
    };
    client.on("error", () => done(true));
    const req = client.request({
      ":method": "POST",
      ":path": `/3/device/${token}`,
      authorization: `bearer ${apnsToken()}`,
      "apns-topic": process.env.APNS_BUNDLE_ID || "com.makeartisthousegreatagain.app",
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    });
    req.setTimeout(8000, () => {
      req.close();
      done(true);
    });
    let status = 0;
    let body = "";
    req.on("response", (h) => (status = Number(h[":status"])));
    req.on("data", (c) => (body += c));
    req.on("end", () => done(!(status === 410 || (status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(body)))));
    req.on("error", () => done(true));
    req.end(JSON.stringify({ aps: { alert: { title: m.title, body: m.body }, sound: "default", "thread-id": m.tag ?? "house" }, url: m.url }));
  });
}

let fcmToken: { value: string; exp: number } | null = null;
async function fcmAccessToken() {
  if (fcmToken && fcmToken.exp > Date.now() + 60_000) return fcmToken.value;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: process.env.FCM_CLIENT_EMAIL,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(process.env.FCM_PRIVATE_KEY!.replace(/\\n/g, "\n"), "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`FCM auth ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  fcmToken = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return fcmToken.value;
}

type Sub = { id: string; kind: "web" | "fcm" | "apns"; endpoint: string; p256dh: string | null; auth: string | null };

/** Returns false when the subscription is gone for good and should be deleted. */
async function sendOne(s: Sub, m: PushMessage): Promise<boolean> {
  if (s.kind === "web") {
    const v = vapid();
    if (!v || !s.p256dh || !s.auth) return true;
    try {
      await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(m), {
        vapidDetails: v,
        TTL: 60 * 60 * 24,
        urgency: "normal",
        topic: m.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined,
        timeout: 8000,
      });
      return true;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      return !(code === 404 || code === 410);
    }
  }
  if (s.kind === "apns") return apnsConfigured() ? sendApns(s.endpoint, m) : true;
  if (!fcmConfigured()) return true;
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${process.env.FCM_PROJECT_ID}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await fcmAccessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token: s.endpoint,
        notification: { title: m.title, body: m.body },
        data: { url: m.url },
        android: { notification: { tag: m.tag, color: "#c6ff3d" } },
        apns: { payload: { aps: { "thread-id": m.tag ?? "house", sound: "default" } } },
      },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (res.ok) return true;
  const body = await res.text();
  return !(res.status === 404 || /UNREGISTERED|INVALID_ARGUMENT.*registration/i.test(body));
}

/** Send now, to the given people who want this topic. Never throws: a failed alert must not fail the action that caused it. */
export async function sendPush(residentIds: string[], topic: Topic | "test" | "alarm", m: PushMessage) {
  const ids = [...new Set(residentIds)].filter(Boolean);
  if (!ids.length) return { sent: 0 };
  try {
    let who = ids;
    // "test" and "alarm" were asked for by the person themselves: always sent.
    if (topic !== "test" && topic !== "alarm") {
      const { data } = await db().from("residents").select("id,notify,active").in("id", ids);
      who = (data ?? []).filter((r) => r.active && (r.notify ?? []).includes(topic)).map((r) => r.id);
    }
    if (!who.length) return { sent: 0 };
    const { data: subs } = await db().from("push_subs").select("id,kind,endpoint,p256dh,auth").in("resident_id", who);
    let sent = 0;
    const gone: string[] = [];
    const ok: string[] = [];
    await Promise.all(
      ((subs ?? []) as Sub[]).map(async (s) => {
        try {
          if (await sendOne(s, m)) {
            sent++;
            ok.push(s.id);
          } else gone.push(s.id);
        } catch {}
      }),
    );
    if (gone.length) await db().from("push_subs").delete().in("id", gone);
    if (ok.length) await db().from("push_subs").update({ last_ok_at: new Date().toISOString() }).in("id", ok);
    return { sent };
  } catch {
    return { sent: 0 };
  }
}

/** Send after the response has gone out, so the person tapping the button never waits on push services. */
export function notifyLater(residentIds: (string | null | undefined)[], topic: Topic, m: PushMessage) {
  const ids = residentIds.filter((x): x is string => !!x);
  if (ids.length) after(() => sendPush(ids, topic, m));
}
