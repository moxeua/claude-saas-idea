/** Dots, dashes and ticks that stand before the entries of a list. "- 40 -" and "–5 °C" keep theirs. */
const BULLET = /^(?:[•◦▪▫●○■□►▶‣⁃∙·✓✔➤★☆*]+|[-–—](?=\s+[^\d\s]))\s*(?=\S)/;

/** What Word writes before the entries of a list, with a tab after it. "o" is its second kind of dot, and § and Ø are dots in a font of their own. */
export const WORD_BULLET = /^\s*(?:[•◦▪●○■·o§Øv]|\d{1,3}[.)])\t+\s*(?=\S)/;

/** A line of text as it looked on the page it was copied from. `gap`: there was an empty line before it. */
export type Line = { text: string; style: string; gap?: true };

const BLOCK = new Set("ADDRESS ARTICLE ASIDE BLOCKQUOTE BR DD DIV DL DT FIGCAPTION FIGURE FOOTER H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION TABLE TBODY TD TH THEAD TR UL".split(" "));
const SKIP = new Set("SCRIPT STYLE NOSCRIPT TEMPLATE SVG IFRAME BUTTON SELECT OPTION INPUT TEXTAREA FORM NAV FOOTER VIDEO AUDIO CANVAS IMG PICTURE".split(" "));
const BOLD = new Set(["B", "STRONG", "TH", "DT"]);

/** Marks shouted lines. What stands in brackets does not count: "CARS (new)" is shouted. */
const kind = (text: string) => { const t = text.replace(/\([^)]*\)/g, ""); return /[a-z]/.test(t) ? "" : /[A-Z]{2}/.test(t) ? "^" : ""; };

/**
 * Turns copied web content into lines, keeping only what tells headings from entries: the heading level, bold, capitals.
 * Works on any DOM, so the same code runs in the visitor's browser and in tests.
 */
export function linesFromDom(root: Node): Line[] {
  const lines: Line[] = [];
  let text = "";
  let bold = 0;
  let heading = "";
  let list = false;
  const flush = () => {
    const clean = text.replace(/[\s\u00a0\u200b]+/g, " ").trim().replace(BULLET, "");
    if (clean) lines.push({ text: clean, style: `${heading || (list ? "li" : "p")}${!heading && bold >= clean.length * 0.8 ? "*" : ""}${kind(clean)}` });
    text = "";
    bold = 0;
  };
  const walk = (node: Node, strong: boolean) => {
    if (node.nodeType === 3) {
      const piece = node.nodeValue ?? "";
      // "Best burger: <b>Joe's</b>" is two things on one line, so a change of weight splits it, but never inside a word.
      if (/[a-z]{2}/i.test(piece) && text.trim() && !heading && strong !== bold > 0 && (/[\s:–—]$/.test(text) || /^[\s:–—]/.test(piece))) flush();
      text += piece;
      if (strong) bold += piece.replace(/\s+/g, " ").length;
      return;
    }
    if (node.nodeType !== 1 && node.nodeType !== 11 && node.nodeType !== 9) return;
    const name = node.nodeName.toUpperCase();
    if (SKIP.has(name) || (node.nodeType === 1 && (node as Element).getAttribute("aria-hidden") === "true")) return;
    const block = BLOCK.has(name);
    if (block) flush();
    const before = [heading, list] as const;
    if (/^H[1-6]$/.test(name)) heading = name.toLowerCase();
    // Word writes its lists as paragraphs, with the dot or the number as text.
    const word = node.nodeType === 1 ? /mso-list:\s*(\w+)/i.exec((node as Element).getAttribute("style") ?? "")?.[1] : undefined;
    if (word?.toLowerCase() === "ignore") return;
    if (name === "LI" || word) list = true;
    const inside = strong || BOLD.has(name);
    node.childNodes.forEach((child) => walk(child, inside));
    if (block) flush();
    [heading, list] = before;
  };
  walk(root, false);
  flush();
  return lines;
}

/** Plain text, for example from a document or an email. A row from a table is a line for each cell, so that the first one can be a category. */
export function linesFromText(text: string): Line[] {
  let gap = false;
  return text.split(/\r?\n/).flatMap((typed) => {
    const row = typed.replace(WORD_BULLET, "• ");
    const cells = row.split("\t").map((t) => t.replace(/[\s\u00a0\u200b]+/g, " ").trim()).filter(Boolean);
    const after = gap;
    gap = !cells.length;
    return cells.map((cell, i) => {
      const t = cell.replace(BULLET, "");
      return { text: t, style: `${cells.length > 1 ? (i ? "cell" : "row") : t === cell ? "p" : "li"}${kind(t)}`, ...(after && !i && { gap: true as const }) };
    });
  });
}
