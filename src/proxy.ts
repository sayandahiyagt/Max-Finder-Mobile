import { NextResponse, type NextRequest } from "next/server";
import { createAuthClient } from "./lib/auth";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const auth = createAuthClient({
    getAll: () => request.cookies.getAll(),
    setAll(changes, headers) {
      for (const { name, value } of changes) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of changes) response.cookies.set(name, value, options);
      for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
    },
  });
  await auth.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    "/", "/faq", "/sign-in", "/sign-up", "/account", "/messages/:path*", "/lost-pets/new",
    "/lost-pets/reports/:id", "/lost-pets/reports/:id/edit", "/lost-pets/reports/:id/photo", "/spottings/:id",
  ],
};
