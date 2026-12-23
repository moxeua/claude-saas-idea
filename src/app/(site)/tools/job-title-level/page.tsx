import type { Metadata } from "next";
import { TryIt } from "@/components/site/article";
import { TitleReader } from "./reader";

export const metadata: Metadata = { title: "Job title to seniority level and department", description: "Paste job titles and get the level (Manager, Director, VP, C-level) and the department of each, with unclear titles marked. Free, in your browser.", alternates: { canonical: "/tools/job-title-level" } };

export default function JobTitlePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h1 className="text-3xl">Job title to level and department</h1>
      <p className="mt-3 mb-8 max-w-prose text-lg text-muted">Paste a column of job titles. Each one gets a level and a department, and titles that can mean different things are marked instead of guessed. Nothing is sent to us.</p>
      <TitleReader />
      <section className="prose mt-14 max-w-prose">
        <h2>How titles are read</h2>
        <p>By written rules, not by a language model, so the same title always gives the same answer. Abbreviations such as VP, SVP, CISO and Mgr are written out first. “Assistant to the CEO” is not a CEO, and a “Product Owner” is not an owner.</p>
        <p>We tested the rules on 128 real job titles from public event lists that had not been used to write them. One level was wrong without being marked, and three departments were missed. The titles were in English and mostly from IT, security, legal and sales, so expect more misses elsewhere.</p>
      </section>
      <TryIt title="Check the whole file" text="Compare titles, countries, company sizes and duplicates with a client's spec, in one go." href="/check" label="Check a lead file" />
    </div>
  );
}
