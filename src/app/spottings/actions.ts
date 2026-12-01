"use server";

import { redirect } from "next/navigation";
import { publishSpotting } from "../../lib/spottings";

export async function submitSpotting(_state: { message: string }, form: FormData) {
  const result = await publishSpotting(form);
  if (result.kind === "saved") redirect(`/spottings/${result.id}`);
  return { message: result.message };
}
