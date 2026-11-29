import Link from "next/link";
import { PasswordForm } from "../auth/password-form";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <section className="form-page">
      <h1>Create your account</h1>
      <p>Use an email address you can confirm.</p>
      <PasswordForm mode="sign-up" />
      <p>Already have an account? <Link href="/sign-in">Sign in</Link></p>
    </section>
  );
}
