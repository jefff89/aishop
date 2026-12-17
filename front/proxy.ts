// proxy.ts
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth/verify-token";
import { unauthenticatedRoutes } from "@/components/auth/unathenticatedRoutes";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get("Authentication")?.value;
  const isAuthenticated = await verifyToken(token);
  const { pathname } = request.nextUrl;

  const isPublicRoute = unauthenticatedRoutes.some((route) =>
    route.exact ? pathname === route.path : pathname.startsWith(route.path),
  );

  if (!isAuthenticated && !isPublicRoute) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Redirect authenticated users away from auth page
  //   if (isAuthenticated && pathname.startsWith("/auth")) {
  //     return NextResponse.redirect(new URL("/", request.url));
  //   }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|.*\\.(?:png|ico|svg|jpg|jpeg|gif|webp|woff2?)$).*)",
  ],
};
