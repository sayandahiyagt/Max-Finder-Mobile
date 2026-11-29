"use server";

import { redirect } from "next/navigation";
import { publishSpotting } from "../../lib/spottings";

export async function submitSpotting(state: { attempt: number; message: string }, form: FormData) {
  const result = await publishSpotting(form);
  if (result.kind === "saved") redirect(`/spottings/${result.id}`);
  return { attempt: state.attempt + 1, message: result.message };
}
