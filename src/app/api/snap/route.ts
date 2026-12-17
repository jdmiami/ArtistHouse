import { generateText, Output } from "ai";
import { z } from "zod";
import { getMe } from "@/lib/session";
import { AI_MODEL, aiAvailable, aiDownReason, markAiDown } from "@/lib/ai";
import { CATEGORIES, PRIORITIES, ZONES } from "@/lib/game";

export const maxDuration = 30;

const ids = <T extends { id: string }>(xs: readonly T[]) => xs.map((x) => x.id) as [string, ...string[]];

const Draft = z.object({
  title: z.string().describe("Short imperative quest title, e.g. 'Fix the dripping kitchen tap'. Max 80 characters."),
  description: z.string().describe("One or two sentences: what is wrong and what to do. Mention safety concerns first if any."),
  zone: z.enum(ids(ZONES)).describe("Room of the house where this is"),
  category: z.enum(ids(CATEGORIES)),
  priority: z.enum(ids(PRIORITIES)).describe("urgent only for safety hazards, leaks, or things blocking daily life"),
  points: z.number().int().min(5).max(50).describe("XP scaled by effort: 5 trivial, 10-20 normal chore, 30-50 big job"),
  est_minutes: z.number().int().min(5).max(480),
  confident: z.boolean().describe("false if the photo does not clearly show a maintenance task"),
});
export type SnapDraft = z.infer<typeof Draft>;

const TYPES = ["image/jpeg", "image/webp", "image/png"];

/** Looks at a photo of something in the house and drafts a quest for it. Nothing is saved here. */
export async function POST(req: Request) {
  const me = await getMe();
  if (!me) return Response.json({ error: "Please sign in." }, { status: 401 });
  const f = await req.formData().catch(() => null);
  const file = f?.get("photo");
  if (!(file instanceof File) || !file.size) return Response.json({ error: "No photo." }, { status: 400 });
  if (!TYPES.includes(file.type) || file.size > 1_100_000) return Response.json({ error: "Use a photo under 1 MB." }, { status: 400 });
  const hint = String(f?.get("hint") ?? "").slice(0, 300).trim();
  const zone = String(f?.get("zone") ?? "");

  if (!aiAvailable()) return Response.json({ engine: "none", note: aiDownReason() || "AI is off, so describe it yourself." });

  try {
    const { output } = await generateText({
      model: AI_MODEL(),
      output: Output.object({ schema: Draft }),
      system: `You help residents of a shared artist house turn a phone photo into a maintenance "quest".
Look at the photo and describe the job someone should do. Be concrete and brief. Never identify or describe people.
Rooms: ${ZONES.map((z) => `${z.id} (${z.name})`).join(", ")}.${ZONES.some((z) => z.id === zone) ? ` The photo was taken in: ${zone}.` : ""}`,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: hint ? `The resident says: "${hint}". Draft the quest.` : "Draft the quest for what this photo shows." },
            { type: "file", mediaType: file.type, data: new Uint8Array(await file.arrayBuffer()) },
          ],
        },
      ],
      maxRetries: 1,
    });
    if (!output) return Response.json({ engine: "none", note: "Couldn't read the photo — describe it yourself." });
    return Response.json({ engine: "ai", draft: { ...output, title: output.title.slice(0, 140), description: output.description.slice(0, 1000) } });
  } catch (e) {
    markAiDown(e);
    return Response.json({ engine: "none", note: aiDownReason() || "AI is off, so describe it yourself." });
  }
}
