import "server-only";

// If the gateway refuses (e.g. no card on the account), skip it for a while so commands and snaps stay instant.
let downUntil = 0;
let downReason = "";
export const aiConfigured = () => !process.env.AI_DISABLED && !!(process.env.VERCEL || process.env.AI_GATEWAY_API_KEY);
export const aiAvailable = () => aiConfigured() && Date.now() > downUntil;
export const aiDownReason = () => downReason;
export const AI_MODEL = () => process.env.AI_MODEL || "google/gemini-3.1-flash-lite";

export function markAiDown(e: unknown) {
  const msg = (e as Error)?.message ?? "";
  console.error("ai error", msg);
  downUntil = Date.now() + 10 * 60_000;
  downReason = /credit card|customer_verification/i.test(msg)
    ? "AI is paused: the Vercel account needs a card on file to unlock its free AI Gateway credits."
    : "AI is temporarily unavailable.";
}
