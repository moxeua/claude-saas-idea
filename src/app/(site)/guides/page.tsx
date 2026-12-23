import type { Metadata } from "next";
import Link from "next/link";
import { GUIDES } from "./list";

export const metadata: Metadata = { title: "Guides for lead sellers", description: "Why clients refuse B2B leads, what lead sellers promise to replace, a campaign spec template, and how to check a file by hand.", alternates: { canonical: "/guides" } };

export default function GuidesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h1 className="text-3xl">Guides for lead sellers</h1>
      <ul className="mt-8 border-t border-line">
        {GUIDES.map((g) => (
          <li key={g.slug} className="relative border-b border-line py-6">
            <h2 className="text-xl">
              <Link href={`/guides/${g.slug}`} className="after:absolute after:inset-0 hover:text-action hover:underline">
                {g.title}
              </Link>
            </h2>
            <p className="mt-1 max-w-prose text-muted">{g.about}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
