import type { ReactNode } from "react";
import Link from "next/link";
import { GUIDES, guide } from "@/app/(site)/guides/list";
import { LinkButton } from "../ui";

/** A page to read: one column of text, wide tables allowed to scroll. */
export function Article({ title, lead, updated, children, end }: { title: string; lead?: ReactNode; updated?: string; children: ReactNode; end?: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {lead && <p className="mt-4 text-lg text-muted">{lead}</p>}
      {updated && <p className="mt-3 text-sm text-muted">Facts last checked on {updated}</p>}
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
    </aside>
  );
}

export function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} rel="noopener" target="_blank" className="link">
      {children}
    </a>
  );
}

/** A guide: the text, one thing to do next, and the guides nearby. */
export function GuidePage({ slug, lead, children, next }: { slug: string; lead: ReactNode; children: ReactNode; next: Parameters<typeof TryIt>[0] }) {
  const g = guide(slug);
  const others = [...GUIDES.filter((x) => x.for === g.for), ...GUIDES.filter((x) => x.for !== g.for)].filter((x) => x.slug !== slug).slice(0, 3);
  return (
    <Article title={g.title} lead={lead} updated={g.updated} end={
      <>
        <TryIt {...next} />
        <nav aria-label="More guides" className="mt-14">
          <h2 className="text-lg">More guides</h2>
          <ul className="mt-3 border-t-[3px] border-ink">{others.map((x) => <li key={x.slug} className="border-b border-line"><Link href={`/guides/${x.slug}`} className="flex min-h-12 items-center py-2 font-semibold underline-offset-4 hover:underline">{x.title}</Link></li>)}</ul>
        </nav>
      </>
    }>{children}</Article>
  );
}
