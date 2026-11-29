import Link from "next/link";
import { listConversations, requireMessagesUser } from "../../lib/conversations";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const userId = await requireMessagesUser(false);
  const threads = await listConversations(userId).catch(() => null);
  return (
    <section className="form-page report-page">
      <h1>Messages</h1>
      {!threads ? <p className="form-error" role="alert">Could not load your threads. Refresh to try again.</p>
        : !threads.length ? <p>No threads yet. Open an active lost pet report to contact its owner.</p>
        : (
          <ul className="report-list" role="list">
            {threads.map(thread => (
              <li key={thread.id}>
                <Link className="report-card" href={`/messages/${thread.id}`} prefetch={false}>
                  <span className="report-card-details">
                    <strong>{thread.petName}</strong>
                    <span className="thread-person">With {thread.otherName}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
