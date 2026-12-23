import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readTitle, titleContains } from "@/engine/title";
import type { JobFunction } from "@/engine/types";

function load(name: string) {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.split(" => ") as [string, string, string]);
}

describe("reading real job titles", () => {
  for (const file of ["real-titles.txt", "real-titles-holdout.txt"]) {
    it(`${file}: reads at least 98% correctly, or asks a person`, () => {
      const rows = load(file);
      const wrong = rows.filter(([title, level]) => {
        const r = readTitle(title);
        return level !== "?" && r.seniority !== level && !r.doubt;
      });
      const missed = rows.filter(([title, , fn]) => fn !== "-" && !readTitle(title).functions.includes(fn as JobFunction));
      expect(rows.length).toBeGreaterThan(100);
      expect(wrong.map((r) => r[0]), "wrong level").toHaveLength(0);
      expect(missed.length / rows.length, missed.map((r) => r[0]).join("; ")).toBeLessThan(0.02);
    });
  }

  it.each([
    ["it is me", []],
    ["Cisco Network Engineer", ["it", "engineering"]],
    ["Directora de TI", []],
  ])("does not invent a function for %s", (title, expected) => {
    expect(readTitle(title).functions.sort()).toEqual([...expected].sort());
  });

  it.each([
    ["Former CIO at Acme", null],
    ["Office of the CEO", null],
    ["Assistant to the CEO", "entry"],
    ["Geschäftsführer", "c_level"],
    ["Directeur Informatique", "director"],
    ["V.P. of I.T.", "vp"],
    ["Snr Mgr Ops", "manager"],
    ["", null],
    ["???", null],
  ])("reads %s as %s", (title, level) => {
    expect(readTitle(title).seniority).toBe(level);
  });
});

describe("matching titles from a spec", () => {
  it("ignores word order, abbreviations and extra words", () => {
    expect(titleContains(readTitle("Senior IT Mgr, EMEA").text, "IT Manager")).toBe(true);
    expect(titleContains(readTitle("Director of IT").text, "IT Director")).toBe(true);
    expect(titleContains(readTitle("Vice President Sales").text, "VP Sales")).toBe(true);
  });
  it("needs whole words", () => {
    expect(titleContains(readTitle("Internal Auditor").text, "Intern")).toBe(false);
    expect(titleContains(readTitle("Product Manager").text, "IT Manager")).toBe(false);
  });
});
