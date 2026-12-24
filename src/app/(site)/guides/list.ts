import type { Metadata } from "next";

export interface Guide { slug: string; title: string; description: string; for: string; updated: string }
const updated = "December 24, 2026";

export const GUIDES: Guide[] = [
  { slug: "only-advertisers-win", for: "After the winners", updated, title: "What to answer when readers say “only advertisers win”", description: "Six publishers answered it in public. What they wrote, which answer holds up, and how to count your own winners in an hour." },
  { slug: "run-a-readers-choice-vote", for: "Before you start", updated, title: "How to run a readers’ choice vote", description: "From the first list of categories to the day after the winners: what to decide, in which order, and what goes wrong." },
  { slug: "readers-choice-rules", for: "Before you start", updated, title: "Readers’ choice rules: what to write down", description: "The nine questions your rules have to answer, with wording you can use." },
  { slug: "how-many-categories", for: "Before you start", updated, title: "How many categories should a “best of” ballot have?", description: "A small calculation that tells you when a category gets too few votes to mean anything." },
  { slug: "google-forms", for: "Before you start", updated, title: "One vote per person with Google Forms", description: "Which settings to use, what they do not stop, and how to clean the answers afterwards." },
  { slug: "what-to-sell", for: "Earning with it", updated, title: "What to sell around a readers’ choice vote", description: "Bigger entries, sponsors and winner packages: what others charge, and which of them cost you trust." },
  { slug: "what-voterfly-and-second-street-cost", for: "Before you start", updated, title: "What VoterFly and Second Street cost", description: "What the two best-known tools for readers’ choice votes ask, where the numbers come from, and which questions to put to their sales people." },
  { slug: "fake-votes", for: "While it runs", updated, title: "How to spot fake votes in an online vote", description: "Seven signs with a spreadsheet formula for each that has one, what each one misses, and what to do with the votes you find." },
  { slug: "announce-the-winners", for: "After the winners", updated, title: "How to announce the winners", description: "The last checks before print, what to publish next to the names, and how to put a mistake right." },
];
export const guide = (slug: string) => GUIDES.find((g) => g.slug === slug)!;
export const guideMeta = (slug: string): Metadata => ({ title: guide(slug).title, description: guide(slug).description, alternates: { canonical: `/guides/${slug}` }, openGraph: { type: "article", title: guide(slug).title, description: guide(slug).description } });
