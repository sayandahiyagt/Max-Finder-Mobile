import type { NextRequest } from "next/server";
import { getAuthClient } from "../../../lib/auth";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  let location = "/sign-in?notice=confirmation-failed";
  if (code) {
    const client = await getAuthClient(true);
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) location = "/";
  }
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}
