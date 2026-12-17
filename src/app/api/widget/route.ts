import { getMe } from "@/lib/session";
import { residentFromWidgetToken, widgetSnapshot, widgetToken } from "@/lib/widget";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * GET /api/widget
 * - From the app (session cookie): the snapshot plus a fresh read-only widget token for the native widget to keep.
 * - From the widget itself (Authorization: Bearer <widget token>): the snapshot only.
 */
export async function GET(req: Request) {
  const bearer = req.headers.get("authorization")?.match(/^Bearer ([\w.-]{20,2000})$/)?.[1];
  if (bearer) {
    const me = await residentFromWidgetToken(bearer);
    if (!me) return Response.json({ error: "signed out" }, { status: 401, headers: NO_STORE });
    return Response.json(await widgetSnapshot(me), { headers: NO_STORE });
  }
  const me = await getMe();
  if (!me) return Response.json({ error: "signed out" }, { status: 401, headers: NO_STORE });
  const [snap, token] = await Promise.all([widgetSnapshot(me), widgetToken(me.id)]);
  return Response.json({ ...snap, token }, { headers: NO_STORE });
}
