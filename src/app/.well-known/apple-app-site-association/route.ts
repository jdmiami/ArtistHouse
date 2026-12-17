// iOS Universal Links: room tags (https links) open the store app. Needs the Apple Team ID (APPLE_TEAM_ID) to name the app.
export function GET() {
  const team = process.env.APPLE_TEAM_ID?.trim();
  if (!team || !/^[A-Z0-9]{10}$/.test(team)) return new Response("Not configured", { status: 404 });
  return Response.json(
    { applinks: { details: [{ appIDs: [`${team}.com.makeartisthousegreatagain.app`], components: [{ "/": "/rooms/*" }, { "/": "/rooms" }, { "/": "/scan" }] }] } },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
