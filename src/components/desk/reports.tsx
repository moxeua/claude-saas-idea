import Link from "next/link";
import { closeReportAction } from "@/app/app/desk-actions";
import { ActionButton } from "../forms";

const KIND = { wrong: "Something is wrong", remove: "Does not want to be listed", abuse: "Offensive or unlawful" } as const;
/** What readers and shops wrote about names on this ballot. */
export function Reports({ rows, href }: { rows: { id: string; name: string; kind: keyof typeof KIND; message: string; email: string; at: string }[]; href: string }) {
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-lg">Messages about names on the ballot</h2>
      <ul className="border-t-[3px] border-gold">
        {rows.map((r) => (
          <li key={r.id} className="grid gap-2 border-b border-line py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-8">
            <div>
              <p><b>{r.name}</b>: {KIND[r.kind]}</p>
              <p className="mt-1 max-w-prose whitespace-pre-line">{r.message}</p>
              <p className="mt-1 text-sm text-muted">{r.at}, from <a className="link" href={`mailto:${r.email}`}>{r.email}</a></p>
            </div>
            <span className="flex flex-wrap items-start gap-3"><Link className="link py-1.5" href={href}>Go to the names</Link><ActionButton size="sm" look="plain" action={closeReportAction.bind(null, r.id)}>Done</ActionButton></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
