import { ImageResponse } from "next/og";
import { Glyph } from "@/lib/glyph";
import { SPLASHES, splashSize } from "@/lib/splash";

// iOS launch screen for the home-screen app: the pixel house on the app's ink background. Built at deploy time.
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => SPLASHES.map((s) => ({ size: `${s.w}x${s.h}` }));

export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const s = splashSize((await params).size);
  if (!s) return new Response("Not found", { status: 404 });
  const icon = Math.round(Math.min(s.w, s.h) * 0.34);
  return new ImageResponse(
    (
      <div style={{ width: s.w, height: s.h, background: "#0b0a12", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", borderRadius: icon * 0.22, overflow: "hidden", boxShadow: `0 0 ${icon * 0.4}px ${icon * 0.02}px rgba(198,255,61,.18)` }}>
          <Glyph px={icon} />
        </div>
        <div style={{ marginTop: icon * 0.22, color: "#c6ff3d", fontSize: icon * 0.13, fontWeight: 700, letterSpacing: icon * 0.006 }}>Artist House</div>
        <div style={{ marginTop: icon * 0.05, color: "#9b97b3", fontSize: icon * 0.065 }}>Make it great again</div>
      </div>
    ),
    { width: s.w, height: s.h, headers: { "Cache-Control": "public, max-age=31536000, immutable" } },
  );
}
