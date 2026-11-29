"use client";

import { useActionState } from "react";
import { signIn, signUp } from "./actions";

export function PasswordForm({ mode, report, map }: {
  mode: "sign-in" | "sign-up";
  report?: string | null;
  map?: string | null;
}) {
  const isSignUp = mode === "sign-up";
  const [state, action, pending] = useActionState(
    isSignUp ? signUp : signIn,
    { email: "", displayName: "", error: "" },
  );

  return (
    <form className="stacked-form" action={action}>
      {!isSignUp && report && <input type="hidden" name="report" value={report} />}
      {!isSignUp && report && map && <input type="hidden" name="map" value={map} />}
      {isSignUp && (
        <label>
          Display name
          <input
            name="displayName"
            autoComplete="nickname"
            required
            maxLength={100}
            defaultValue={state.displayName}
          />
        </label>
      )}
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={state.email} />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          required
          minLength={isSignUp ? 8 : undefined}
          aria-describedby={isSignUp ? "password-hint" : undefined}
        />
      </label>
      {isSignUp && <p id="password-hint">Use at least 8 characters.</p>}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending}>
        {isSignUp
          ? pending ? "Creating account…" : "Create account"
          : pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
