import type { ReactNode } from "react";
import { LinkButton } from "../ui";

/** A page to read: one column of text, wide tables allowed to scroll. */
export function Article({ title, lead, updated, children, end }: { title: string; lead?: ReactNode; updated?: string; children: ReactNode; end?: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h1 className="text-3xl">{title}</h1>
      {lead && <p className="mt-4 text-lg text-muted">{lead}</p>}
      {updated && <p className="mt-3 text-sm text-muted">Last checked on {updated}</p>}
      <div className="prose mt-8">{children}</div>
      {end}
    </article>
  );
}

export function TryIt({ title, text, href, label }: { title: string; text: string; href: string; label: string }) {
  return (
    <aside className="mt-14">
      <div className="sheet flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-6">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="text-lg">{title}</h2>
          <p className="mt-1 text-muted">{text}</p>
        </div>
        <LinkButton href={href}>{label}</LinkButton>
      </div>
      <div className="perforated" aria-hidden="true" />
    </aside>
  );
}

export function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} rel="noopener" target="_blank">
      {children}
    </a>
  );
}
