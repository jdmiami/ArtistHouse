"use client";
import { setHouseTimeZone } from "@/lib/game";

/** Sets the house clock in the browser before anything below renders, so client "today/late" matches the server. */
export function HouseClock({ tz }: { tz?: string }) {
  setHouseTimeZone(tz);
  return null;
}
