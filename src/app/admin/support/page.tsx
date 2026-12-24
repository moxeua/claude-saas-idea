import { ActionButton } from "@/components/forms";
import { Empty, PageTitle, Tag } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { supportInbox } from "@/server/services/admin";
import { requireAdmin } from "@/server/session";
import { closeSupportAction } from "../actions";

export default async function SupportInboxPage() {
  await requireAdmin();
  const rows = await supportInbox();
  return (
    <>
      <PageTitle lead="Answer from your own mailbox. Closed messages are deleted after a year.">Support</PageTitle>
      {rows.length ? (
        <ul className="border-t-[3px] border-ink">
          {rows.map((m) => (
            <li key={m.id} className="grid gap-2 border-b border-line py-4">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <Tag tone={m.status === "open" ? "gold" : "grey"}>{m.status === "open" ? "Open" : "Closed"}</Tag>
                <b>{m.topic}</b>
                <a className="link" href={`mailto:${m.email}?subject=${encodeURIComponent(`Fairest: ${m.topic}`)}`}>
                  {m.email}
                </a>
                <span className="text-muted">{longDate(m.createdAt)}</span>
              </p>
              <p className="max-w-prose whitespace-pre-line">{m.message}</p>
              <ActionButton size="sm" look="plain" action={closeSupportAction.bind(null, m.id, m.status === "open")}>
                {m.status === "open" ? "Close" : "Open again"}
              </ActionButton>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No messages" />
      )}
    </>
  );
}
