"use client";

import { useActionState, useId } from "react";
import { messageLimit } from "../../lib/message-input";
import { sendMessage } from "./actions";

export function MessageComposer({ id }: { id: string }) {
  const [state, action, pending] = useActionState(sendMessage, { kind: "idle" });
  const errorId = useId();
  return (
    <form className="stacked-form message-composer" action={action}>
      <input type="hidden" name="conversationId" value={id} />
      <label>
        Message
        <textarea name="content" rows={3} maxLength={messageLimit} readOnly={pending}
          defaultValue={state.kind === "error" ? state.draft : ""}
          aria-describedby={state.kind === "error" ? errorId : undefined} />
      </label>
      {state.kind === "error" && <p className="form-error" id={errorId} role="alert">{state.message}</p>}
      {state.kind === "sent" && !pending && <p role="status">Message sent.</p>}
      <button type="submit" disabled={pending}>{pending ? "Sending…" : "Send"}</button>
    </form>
  );
}
