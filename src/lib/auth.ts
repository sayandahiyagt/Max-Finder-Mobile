import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { cookies } from "next/headers";
import { readEnvironment } from "./environment";

const { stage, supabase } = readEnvironment();

export function createAuthClient(cookieMethods: CookieMethodsServer) {
  return createServerClient(supabase.url, supabase.publishableKey, {
    cookies: cookieMethods,
    cookieOptions: {
      // Cookies are shared across ports. Keep Version A separate from the reference app.
      name: stage === "local" ? "sb-max-finder-version-a-auth-token" : undefined,
      httpOnly: true,
      secure: stage !== "local",
    },
  });
}

export async function getAuthClient(writable: boolean) {
  const store = await cookies();
  return createAuthClient({
    getAll: () => store.getAll(),
    setAll(changes) {
      if (!writable) return; // The proxy persists refreshes before rendering.
      for (const { name, value, options } of changes) store.set(name, value, options);
    },
  });
}

export async function getVerifiedUser(writable: boolean) {
  const client = await getAuthClient(writable);
  const { data: { user } } = await client.auth.getUser();
  return user?.email_confirmed_at && !user.is_anonymous ? { client, user } : null;
}
