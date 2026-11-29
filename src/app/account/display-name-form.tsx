"use client";

import { useActionState } from "react";
import { saveDisplayName } from "./actions";

export function DisplayNameForm({ displayName }: { displayName: string }) {
  const [state, action, pending] = useActionState(saveDisplayName, {
    kind: "idle",
    displayName,
  });

  return (
    <form className="stacked-form" action={action}>
      <label>
        Display name
        <input
          name="displayName"
          autoComplete="nickname"
          defaultValue={state.displayName}
          maxLength={100}
          required
          readOnly={pending}
        />
      </label>
      <button type="submit" disabled={pending}>{pending ? "Saving…" : "Save display name"}</button>
      {state.kind === "error" && <p className="form-error" role="alert">{state.message}</p>}
      {state.kind === "saved" && <p role="status">Display name saved.</p>}
    </form>
  );
}
