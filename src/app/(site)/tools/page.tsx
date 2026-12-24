import type { Metadata } from "next";
import Link from "next/link";
import { READY_COUNT } from "@/lib/ready";

export const metadata: Metadata = { title: "Free tools for a readers’ choice vote", description: "Check an old ballot for fake votes, pick categories, write the rules, and print a “vote for us” poster. No account needed.", alternates: { canonical: "/tools" } };

const TOOLS = [
  { href: "/tools/check-a-ballot", name: "Check a ballot you ran", who: "For papers", text: "Open the answers from Google Forms or another tool. You see repeated mailboxes, crowded connections, and wins that came from nowhere.", get: "A report you can print" },
  { href: "/tools/categories", name: "Category list", who: "For papers", text: `${READY_COUNT} categories in twelve groups. Tick what fits your town.`, get: "A list to copy, or a spreadsheet" },
  { href: "/tools/rules", name: "Rules writer", who: "For papers", text: "A dozen questions, from who can win to what money can buy.", get: "Rules in plain words" },
  { href: "/tools/poster", name: "“Vote for us” poster", who: "For businesses", text: "Your name, the category, and a code that opens the ballot. Works for any vote.", get: "A page to print" },
];

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-3xl text-3xl sm:text-4xl">Free tools for a readers’ choice vote</h1>
      <p className="mt-4 max-w-prose text-lg">Useful with or without Fairest. No account, and what you type or open stays in your browser.</p>
      <ul className="mt-10 border-t-[3px] border-ink">
        {TOOLS.map((t) => (
          <li key={t.href} className="group relative grid gap-x-10 gap-y-1 border-b border-line py-6 hover:bg-field sm:grid-cols-[minmax(0,4fr)_minmax(0,6fr)_minmax(0,3fr)] sm:px-3">
            <div><h2 className="text-xl"><Link href={t.href} className="underline-offset-[6px] group-hover:underline after:absolute after:inset-0">{t.name}</Link></h2><p className="text-sm text-muted">{t.who}</p></div>
            <p>{t.text}</p>
            <p className="font-semibold sm:text-right">{t.get}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
