export const messageLimit = 2000;

export function readMessage(value: FormDataEntryValue | null) {
  const draft = typeof value === "string" ? value.replace(/\r\n?/g, "\n") : "";
  const content = typeof value === "string" && draft.length <= messageLimit && !draft.includes("\0")
    ? draft.trim() : null;
  return { content, draft: draft.slice(0, messageLimit) };
}
