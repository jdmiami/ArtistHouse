import { NextResponse, type NextRequest } from "next/server";

// Optimistic gate only — real checks happen in every page and server action (requireMe).
export function proxy(req: NextRequest) {
  if (!req.cookies.get("ah_session")) {
    // Opening the app signed out: the welcome screen, with Sign up / Log in.
    if (req.nextUrl.pathname === "/") return NextResponse.redirect(new URL("/hello", req.url));
    const to = new URL("/login", req.url);
    // Come back here after signing in (e.g. a room tag scanned with the phone camera).
    const back = req.nextUrl.pathname + req.nextUrl.search;
    if (req.method === "GET" && back !== "/") to.searchParams.set("next", back);
    return NextResponse.redirect(to);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!hello|login|join|setup|api|_next|favicon.ico|icon|apple-icon|manifest|shortcut|splash|screenshots|sw\\.js|badge\\.png|\\.well-known|offline|privacy|support).*)"],
};
