"use client";

import { useActionState } from "react";
import { messageOwner } from "./actions";

export function MessageOwnerForm({ reportId }: { reportId: string }) {
  const [error, action, pending] = useActionState(messageOwner, "");
  return (
    <form action={action}>
      <input type="hidden" name="reportId" value={reportId} />
      <button className="action-link message-owner" type="submit" disabled={pending}>
        {pending ? "Opening thread…" : "Message owner"}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
