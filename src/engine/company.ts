import { distance, plain } from "./text";

const LEGAL = new Set(
  `inc incorporated llc llp lp ltd limited plc corp corporation co company gmbh ag kg kgaa ug ohg mbh se sa sas sarl sasu eurl srl spa sl slu
  bv nv cv vof ab aps as asa oy oyj ks kk pte pty pvt private sdn bhd lda ltda eirl sro doo dd zrt kft rt nyrt ehf hf jsc pjsc ojsc ooo pc pllc pa
  holding holdings group`
    .split(/\s+/)
    .filter(Boolean),
);

/** Joins single letters so "I.B.M." and "IBM", or "S.A." and "SA", compare equal. */
function joinInitials(words: string[]): string[] {
  const out: string[] = [];
  let run = "";
  for (const w of words) {
    if (w.length === 1 && /[a-z]/.test(w)) {
      run += w;
      continue;
    }
    if (run) out.push(run);
    run = "";
    out.push(w);
  }
  if (run) out.push(run);
  return out;
}

/** "The Acme Co., Ltd." and "ACME" give the same key. Empty when nothing useful is left. */
export function companyKey(name: string): string {
  // Drop a trailing bracket such as "(formerly Foo)" or "(UK)".
  const base = plain(name.replace(/\s*\([^)]*\)\s*$/, "") || name);
  let words = joinInitials(base.split(" ").filter(Boolean));
  if (words.length > 1 && words[0] === "the") words = words.slice(1);
  while (words.length > 1 && LEGAL.has(words[words.length - 1]!)) words = words.slice(0, -1);
  if (words.length > 1 && words[words.length - 1] === "and") words = words.slice(0, -1);
  return words.join(" ");
}

/** Whether two company keys are close enough to ask a person about. */
export function nearCompany(a: string, b: string): boolean {
  if (!a || !b || a === b) return false;
  const joinedA = a.replace(/ /g, "");
  const joinedB = b.replace(/ /g, "");
  if (joinedA === joinedB) return true;
  const shorter = joinedA.length < joinedB.length ? joinedA : joinedB;
  if (shorter.length < 4) return false;
  const wa = a.split(" ");
  const wb = b.split(" ");
  const [few, many] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
  // One name starts with the whole of the other: "deutsche bank" and "deutsche bank securities".
  if (few.every((w, i) => many[i] === w) && (few.length > 1 || few[0]!.length >= 5)) return true;
  const limit = shorter.length >= 9 ? 2 : shorter.length >= 5 ? 1 : 0;
  return limit > 0 && distance(joinedA, joinedB, limit) <= limit;
}
