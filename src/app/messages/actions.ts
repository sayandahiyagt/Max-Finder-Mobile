"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addMessage, requireMessagesUser, startConversation } from "../../lib/conversations";
import { readRecordId } from "../../lib/form-data";
import { readMessage } from "../../lib/message-input";

export async function messageOwner(_state: string, form: FormData): Promise<string> {
  const finderId = await requireMessagesUser(true);
  const reportId = readRecordId(form.get("reportId"));
  const unavailable = "This report can no longer start an in-app thread.";
  if (!reportId) return unavailable;

  let id;
  try {
    id = await startConversation(reportId, finderId);
  } catch {
    return "Could not open the thread. Try again.";
  }
  if (!id) return unavailable;
  revalidatePath("/messages");
  redirect(`/messages/${id}`);
}

type SendState = { kind: "idle" | "sent" } | { kind: "error"; message: string; draft: string };

export async function sendMessage(_state: SendState, form: FormData): Promise<SendState> {
  const senderId = await requireMessagesUser(true);
  const conversationId = readRecordId(form.get("conversationId"));
  const { content, draft } = readMessage(form.get("content"));
  if (!conversationId) return { kind: "error", message: "This thread can’t accept messages.", draft };
  if (content === null) return { kind: "error", message: "Use 2,000 characters or fewer in your message.", draft };
  if (!content) return { kind: "error", message: "Write a message before sending.", draft };
  const sent = await addMessage(conversationId, senderId, content).catch(() => null);
  if (sent === null) return { kind: "error", message: "Could not send your message. Try again.", draft };
  revalidatePath(`/messages/${conversationId}`);
  if (!sent) return { kind: "error", message: "This thread can’t accept messages.", draft };
  return { kind: "sent" };
}
