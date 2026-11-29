import Link from "next/link";
import { readRecordId } from "../../lib/form-data";
import { PasswordForm } from "../auth/password-form";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { notice, report, map } = await searchParams;
  return (
    <section className="form-page">
      <h1>Sign in to MaxFinder</h1>
      {notice === "check-email" && (
        <p role="status">Check your email for a confirmation link if you’re new to MaxFinder. Open it in this browser.</p>
      )}
      {notice === "confirmation-failed" && (
        <p className="form-error" role="alert">Could not confirm your email. Open the latest link in the browser where you signed up.</p>
      )}
      {notice === "sign-out-failed" && (
        <p className="form-error" role="alert">Could not sign out. Try again.</p>
      )}
      {notice === "report" && <p role="status">Sign in to create or edit a lost pet report.</p>}
      {notice === "messages" && <p role="status">Sign in to open Messages.</p>}
      <PasswordForm mode="sign-in" report={readRecordId(report)} map={readRecordId(map)} />
      <p>New to MaxFinder? <Link href="/sign-up">Create an account</Link></p>
    </section>
  );
}
