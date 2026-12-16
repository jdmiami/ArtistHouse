"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let sbSingleton: SupabaseClient | null = null;
const getClient = (url: string, key: string) =>
  (sbSingleton ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }));

// Listens for "something changed" pings and refreshes the server-rendered view. No data flows to the browser this way.
export function Realtime() {
  const router = useRouter();
  const last = useRef(0);
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const refresh = () => {
      if (Date.now() - last.current < 800) return;
      last.current = Date.now();
      router.refresh();
    };
    let cleanup = () => {};
    if (url && key) {
      const sb = getClient(url, key);
      const ch = sb.channel("house").on("broadcast", { event: "changed" }, refresh).subscribe();
      cleanup = () => void sb.removeChannel(ch);
    }
    const poll = setInterval(() => document.visibilityState === "visible" && refresh(), 60_000);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      cleanup();
      clearInterval(poll);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);
  return null;
}
