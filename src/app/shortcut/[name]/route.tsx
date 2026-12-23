import { ImageResponse } from "next/og";

// Small icons for the long-press menu on the installed web app (manifest "shortcuts").
const PATHS: Record<string, { d: string; color: string }> = {
  log: { d: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 7v5l3.5 2", color: "#00786e" },
  quest: { d: "M12 5v14M5 12h14", color: "#5a2fd0" },
  oracle: { d: "M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8z", color: "#c2186f" },
  snap: { d: "M4 8h3l2-3h6l2 3h3v11H4zM12 10.5a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z", color: "#8a5a00" },
  perks: { d: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1", color: "#8a5a00" },
};

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const p = PATHS[(await params).name];
  if (!p) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: 96, height: 96, display: "flex", alignItems: "center", justifyContent: "center", background: "#f3ede1", borderRadius: 24 }}>
        <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke={p.color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d={p.d} />
        </svg>
      </div>
    ),
    { width: 96, height: 96, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
