import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Server-only DB client. RLS lets a request through only when it carries x-app-secret. */
export function db() {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.APP_DB_SECRET;
  if (!url || !key || !secret) throw new Error("Missing Supabase env vars (see .env.example)");
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-app-secret": secret } },
  });
  return client;
}

/** Tell every open browser that something changed (Supabase Realtime broadcast, no data in the payload). */
export async function broadcastChange() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ topic: "house", event: "changed", payload: { at: Date.now() } }] }),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // Realtime is a nicety; clients also poll.
  }
}
