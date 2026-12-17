import "server-only";
import { revalidatePath } from "next/cache";
import { broadcastChange } from "./db";

export type FormState = { error?: string; ok?: string } | undefined;

export const str = (f: FormData, k: string, max = 500) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};
export const num = (f: FormData, k: string, d: number) => {
  const n = Number(f.get(k));
  return Number.isFinite(n) && String(f.get(k) ?? "").trim() !== "" ? n : d;
};
export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const PHOTO_TYPES = ["image/jpeg", "image/webp", "image/png"] as const;

/** Re-render every open screen: revalidate, then ping browsers over Supabase Realtime. */
export async function changed() {
  revalidatePath("/", "layout");
  await broadcastChange();
}
