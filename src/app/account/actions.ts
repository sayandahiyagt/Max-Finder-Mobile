"use server";

import { updateDisplayName } from "../../lib/account";

type DisplayNameState =
  | { kind: "idle" | "saved"; displayName: string }
  | { kind: "error"; displayName: string; message: string };

export async function saveDisplayName(
  _state: DisplayNameState,
  form: FormData,
): Promise<DisplayNameState> {
  return updateDisplayName(form.get("displayName"));
}
