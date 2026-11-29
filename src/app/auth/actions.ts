"use server";

import { redirect } from "next/navigation";
import { getAuthClient } from "../../lib/auth";
import { isValidDisplayName, normalizeDisplayName } from "../../lib/display-name";
import { readRecordId } from "../../lib/form-data";
import { activityDetailHref } from "../../lib/map-navigation";

type FormState = { email: string; displayName: string; error: string };

async function authenticate(
  mode: "sign-in" | "sign-up",
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const rawEmail = form.get("email");
  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const displayName = mode === "sign-up" ? normalizeDisplayName(form.get("displayName")) : "";
  const values = { email, displayName: displayName.slice(0, 100) };
  const password = form.get("password");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ...values, email: email.slice(0, 254), error: "Enter a valid email address." };
  }
  if (mode === "sign-up" && !isValidDisplayName(displayName)) {
    return { ...values, error: "Enter a display name of 1 to 100 characters on one line." };
  }
  if (typeof password !== "string" || !password) {
    return { ...values, error: "Enter your password." };
  }

  const client = await getAuthClient(true);
  if (mode === "sign-up") {
    if (password.length < 8) return { ...values, error: "Use at least 8 characters for your password." };
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error?.code === "email_address_invalid") {
      return { ...values, error: "Enter a valid email address." };
    }
    if (error?.code === "weak_password") {
      return { ...values, error: "Choose a stronger password." };
    }
    if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
      return { ...values, error: "Could not create an account. Try again in a moment." };
    }
    if (data.session) redirect("/");
    redirect("/sign-in?notice=check-email");
  }

  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") {
    return { ...values, error: "Confirm your email before signing in." };
  }
  if (error) {
    return {
      ...values,
      error: error.code === "invalid_credentials"
        ? "Email or password is incorrect."
        : "Could not sign in. Try again in a moment.",
    };
  }
  const report = readRecordId(form.get("report"));
  redirect(report ? activityDetailHref("lost", report, form.get("map")) : "/");
}

export async function signIn(state: FormState, form: FormData) {
  return authenticate("sign-in", state, form);
}

export async function signUp(state: FormState, form: FormData) {
  return authenticate("sign-up", state, form);
}

export async function signOut() {
  const client = await getAuthClient(true);
  const { error } = await client.auth.signOut({ scope: "local" });
  redirect(error ? "/sign-in?notice=sign-out-failed" : "/sign-in");
}
