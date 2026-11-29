import Link from "next/link";
import { notFound } from "next/navigation";
import { findConversation, requireMessagesUser } from "../../../lib/conversations";
import { readRecordId } from "../../../lib/form-data";
import { MessageComposer } from "../message-composer";
import { ThreadRefresh } from "../thread-refresh";

export const metadata = { title: "Private thread" };

const closedReason = {
  found: "The pet was marked found.",
  removed: "The owner removed this report.",
  email: "The owner switched this report to email.",
};

export default async function ThreadPage({ params }: PageProps<"/messages/[id]">) {
  const [userId, route] = await Promise.all([requireMessagesUser(false), params]);
  const id = readRecordId(route.id);
  if (!id) notFound();
  const thread = await findConversation(id, userId).catch(() => undefined);
  if (thread === null) notFound();

  return (
    <section className="form-page report-page">
      <ThreadRefresh key={id} />
      <h1 className="thread-title">{thread?.petName ?? "Private thread"}</h1>
      {thread ? (
        <>
          <p className="thread-person">With {thread.otherName}</p>
          {thread.messages.length ? (
            <ol className="thread-history" role="list" aria-label="Message history">
              {thread.messages.map(message => (
                <li key={message.id} className={`thread-bubble ${message.own ? "thread-sent" : "thread-received"}`}>
                  <div className="thread-message-meta">
                    <strong>{message.own ? "You" : thread.otherName}</strong>
                    <time dateTime={message.createdAt.toISOString()}>{message.createdAt.toLocaleString("en-US", {
                      dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
                    })} UTC</time>
                  </div>
                  <p dir="auto">{message.content}</p>
                </li>
              ))}
            </ol>
          ) : <p className="thread-empty">No messages yet.</p>}
          {thread.access === "open" ? <MessageComposer id={thread.id} /> : (
            <div className="report-contact thread-empty">
              <h2>This thread is read-only</h2>
              <p>{closedReason[thread.access]} You can still read your messages here.</p>
            </div>
          )}
        </>
      ) : <p className="form-error" role="alert">Could not load this thread. Refresh to try again.</p>}
      <Link className="action-link" href="/messages">Back to Messages</Link>
    </section>
  );
}
