import { NextResponse, type NextRequest } from "next/server";

// Optimistic gate only — real checks happen in every page and server action (requireMe).
export function proxy(req: NextRequest) {
  if (!req.cookies.get("ah_session")) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|join|setup|api|_next|favicon.ico|icon|apple-icon|manifest|shortcut|sw\\.js|badge\\.png|offline|privacy|support).*)"],
};
