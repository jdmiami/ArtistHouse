import { createAvatar } from "@dicebear/core";
import * as collection from "@dicebear/collection";
import { AVATAR_STYLES } from "@/lib/game";

// Avatars are generated locally — no third-party avatar service sees resident names.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const styleName = (AVATAR_STYLES as readonly string[]).includes(url.searchParams.get("style") ?? "")
    ? (url.searchParams.get("style") as (typeof AVATAR_STYLES)[number])
    : "adventurer";
  const seed = (url.searchParams.get("seed") ?? "house").slice(0, 64);
  const bg = /^[0-9a-f]{6}$/i.test(url.searchParams.get("bg") ?? "") ? url.searchParams.get("bg")! : "c6ff3d";
  const style = collection[styleName] as Parameters<typeof createAvatar>[0];
  const svg = createAvatar(style, { seed, backgroundColor: [bg], radius: 22 }).toString();
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
