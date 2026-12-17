// Hours logged with no signal wait here (on this device only) until the house is reachable again.
export type QueuedHours = { id: string; handle: string; hours: string; note: string; quest_id: string; work_date: string; kind?: string; at: number };

const KEY = "ah-offline-hours-v1";
export const QUEUE_EVENT = "ah-queue-changed";

export function readQueue(): QueuedHours[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as QueuedHours[];
  } catch {
    return [];
  }
}

export function writeQueue(q: QueuedHours[]) {
  localStorage.setItem(KEY, JSON.stringify(q));
  window.dispatchEvent(new Event(QUEUE_EVENT));
}

export function queueHours(handle: string, f: FormData) {
  const get = (k: string) => String(f.get(k) ?? "");
  writeQueue([...readQueue(), { id: crypto.randomUUID(), handle, hours: get("hours"), note: get("note"), quest_id: get("quest_id"), work_date: get("work_date"), kind: get("kind"), at: Date.now() }]);
}

export function toFormData(e: QueuedHours) {
  const f = new FormData();
  f.set("hours", e.hours);
  f.set("note", e.note);
  f.set("quest_id", e.quest_id);
  f.set("work_date", e.work_date);
  if (e.kind) f.set("kind", e.kind);
  f.set("client_id", e.id ?? `${e.handle}-${e.at}`);
  return f;
}

/** A server action that failed because the network is gone (not a redirect or server error). */
export const isNetworkError = (e: unknown) => e instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine);
