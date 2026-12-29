import { NextResponse, type NextRequest } from "next/server";
import { safeEqual, SESSION_COOKIE, sessionToken } from "@/lib/auth/session";

export async function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  const cookie = request.cookies.get(SESSION_COOKIE)?.value ?? "";
  // Without a configured password the site stays closed.
  if (password && safeEqual(cookie, await sessionToken(password))) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = { matcher: ["/((?!login|api/login|_next/static|_next/image|icon.svg).*)"] };
