import "server-only";

import { redirect } from "next/navigation";
import { getVerifiedUser } from "./auth";
import { getDatabase } from "./db";
import { isValidDisplayName, normalizeDisplayName } from "./display-name";

async function requireAccountId() {
  const session = await getVerifiedUser(false);
  if (!session) redirect("/sign-in");
  return session.user.id;
}

export async function getAccount() {
  const id = await requireAccountId();
  return getDatabase().user.findUnique({
    where: { id },
    select: {
      displayName: true,
      lostReports: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, petName: true, status: true, photoPath: true, photoPositionX: true, photoPositionY: true, photoZoom: true },
      },
    },
  }).catch(() => null);
}

export async function updateDisplayName(value: FormDataEntryValue | null) {
  const id = await requireAccountId();
  const name = normalizeDisplayName(value);
  if (!isValidDisplayName(name)) {
    return {
      kind: "error",
      displayName: name.slice(0, 100),
      message: "Enter a display name of 1 to 100 characters on one line.",
    } as const;
  }

  const result = await getDatabase().user.updateMany({
    where: { id },
    data: { displayName: name },
  }).catch(() => null);
  if (!result?.count) {
    return {
      kind: "error",
      displayName: name,
      message: "Could not save your display name. Try again.",
    } as const;
  }
  return { kind: "saved", displayName: name } as const;
}
