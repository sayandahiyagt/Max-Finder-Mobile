"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changeLostReportStatus, saveLostReport, type LostReportState } from "../../lib/lost-reports";

async function save(mode: "create" | "edit", form: FormData): Promise<LostReportState> {
  const result = await saveLostReport(mode, form);
  if (result.kind === "saved") {
    revalidatePath("/account");
    const detail = `/lost-pets/reports/${result.id}`;
    if (mode === "create") redirect(`${detail}?view=details`);
    revalidatePath(`${detail}/edit`);
    revalidatePath(detail);
    return { kind: "saved" };
  }
  return result;
}

export async function submitLostReport(_state: LostReportState, form: FormData) {
  return save("create", form);
}

export async function updateLostReport(_state: LostReportState, form: FormData) {
  return save("edit", form);
}

export async function updateLostReportStatus(_state: LostReportState, form: FormData) {
  const result = await changeLostReportStatus(form);
  if (result.kind === "saved") {
    revalidatePath("/account");
    if (result.intent === "share" || result.intent === "remove") revalidatePath("/");
    if (result.intent === "remove") redirect("/account");
    if (result.intent === "found") revalidatePath(`/lost-pets/reports/${result.id}/edit`);
  }
  return result;
}
