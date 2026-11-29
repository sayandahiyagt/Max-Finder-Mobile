import "server-only";

import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { getVerifiedUser } from "./auth";
import { getDatabase } from "./db";

export async function requireMessagesUser(writable: boolean) {
  const session = await getVerifiedUser(writable);
  if (!session) redirect("/sign-in?notice=messages");
  return session.user.id;
}

export async function startConversation(reportId: string, finderId: string) {
  return getDatabase().$transaction(async db => {
    // The report owns the owner identity. Lock it before checking or writing the thread
    // so a concurrent status or contact change cannot slip past eligibility.
    const [eligible] = await db.$queryRaw<{ id: string }[]>`
      select id from public.lost_pet_reports
      where id = ${reportId}::uuid and owner_id <> ${finderId}::uuid
        and status = 'LOST' and contact_method = 'in_app'
      for no key update
    `;
    if (!eligible) return null;
    const pair = { reportId, finderId };
    const existing = await db.conversation.findUnique({
      where: { reportId_finderId: pair }, select: { id: true },
    });
    if (existing) return existing.id;
    const created = await db.conversation.create({ data: { id: randomUUID(), ...pair }, select: { id: true } });
    return created.id;
  });
}

export async function addMessage(conversationId: string, senderId: string, content: string) {
  return getDatabase().$transaction(async db => {
    // Mark found, remove, and contact edits update this same row. Keep its lock until
    // the insert commits so eligibility is checked in the same order as those writes.
    const [eligible] = await db.$queryRaw<{ id: string }[]>`
      select r.id from public.conversations c
      join public.lost_pet_reports r on r.id = c.report_id
      where c.id = ${conversationId}::uuid
        and (c.finder_id = ${senderId}::uuid or r.owner_id = ${senderId}::uuid)
        and r.status = 'LOST' and r.contact_method = 'in_app'
      for no key update of r
    `;
    if (!eligible) return false;
    await db.message.create({ data: { conversationId, senderId, content }, select: { id: true } });
    return true;
  }, { isolationLevel: "ReadCommitted" });
}

const threadFields = {
  id: true,
  finderId: true,
  finder: { select: { displayName: true } },
  report: { select: { petName: true, owner: { select: { displayName: true } } } },
} satisfies Prisma.ConversationSelect;

function participant(userId: string) {
  return { OR: [{ finderId: userId }, { report: { ownerId: userId } }] };
}

function summarize(thread: Prisma.ConversationGetPayload<{ select: typeof threadFields }>, userId: string) {
  const isFinder = thread.finderId === userId;
  return {
    id: thread.id,
    petName: thread.report.petName,
    otherName: isFinder ? thread.report.owner.displayName || "Pet owner" : thread.finder.displayName || "Finder",
  };
}

export async function listConversations(userId: string) {
  const threads = await getDatabase().conversation.findMany({
    where: participant(userId), select: threadFields, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return threads.map(thread => summarize(thread, userId));
}

export async function findConversation(id: string, userId: string) {
  const thread = await getDatabase().conversation.findUnique({
    where: { id, ...participant(userId) },
    select: {
      ...threadFields,
      report: { select: { ...threadFields.report.select, status: true, contactMethod: true } },
      messages: {
        orderBy: { id: "asc" }, select: { id: true, senderId: true, content: true, createdAt: true },
      },
    },
  });
  if (!thread) return null;
  const { status, contactMethod } = thread.report;
  return {
    ...summarize(thread, userId),
    access: status === "FOUND" ? "found" : status === "REMOVED" ? "removed" : contactMethod === "email" ? "email" : "open",
    messages: thread.messages.map(({ id, senderId, content, createdAt }) => ({
      id: id.toString(), own: senderId === userId, content, createdAt,
    })),
  } as const;
}
