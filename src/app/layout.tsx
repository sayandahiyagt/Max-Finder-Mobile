import Link from "next/link";
import type { ReactNode } from "react";
import { getAuthClient } from "../lib/auth";
import { signOut } from "./auth/actions";
import "./globals.css";

export const metadata = {
  title: { default: "Explore | MaxFinder", template: "%s | MaxFinder" },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const client = await getAuthClient(false);
  const { data } = await client.auth.getClaims();

  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link className="brand" href="/">MaxFinder</Link>
          <nav aria-label="Main navigation">
            <Link href="/">Explore</Link>
            <Link href="/faq">FAQ</Link>
            {data?.claims.sub ? (
              <>
                {!data.claims.is_anonymous && <>
                  <Link href="/messages">Messages</Link>
                  <Link href="/account">Account</Link>
                </>}
                <form action={signOut}><button type="submit">Sign out</button></form>
              </>
            ) : (
              <Link href="/sign-in">Sign in</Link>
            )}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
