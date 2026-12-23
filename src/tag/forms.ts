import { cleanEmail } from "./people";

export type Filled = { email: string | null; phone: string | null; form: { id: string; page: string } };

const FIELD = "input:not([type=hidden]):not([type=password]):not([type=checkbox]):not([type=radio]),textarea";
const hint = (el: Element) => ["type", "name", "id", "autocomplete", "placeholder", "aria-label", "data-name"].map((a) => el.getAttribute(a) ?? "").join(" ").toLowerCase();

export const emailField = (el: Element) => /e-?mail/.test(hint(el));
const phoneField = (el: Element) => /\btel\b|phone|mobile|\bcell/.test(hint(el));

/** Signing in is not a new customer. Forms marked data-stub-ignore are never read. */
function skip(box: Element): boolean {
  if (box.closest("[data-stub-ignore]")) return true;
  if (box.querySelector("input[autocomplete=current-password]")) return true;
  if (!box.querySelector("input[type=password]")) return false;
  const words = [box.id, box.getAttribute("class"), box.getAttribute("action"), box.querySelector("button,[type=submit]")?.textContent].join(" ");
  return /log-?_?\s?in|sign-?_?\s?in(?!g)|password-?reset/i.test(words);
}

/** A name that stays the same from one visit to the next, so a form can be watched over time. */
export function formName(box: Element): string {
  const attr = (n: string) => box.getAttribute(n)?.trim() ?? "";
  const from = attr("data-stub-name") || attr("data-form-id") || attr("id") || attr("name") || attr("aria-label");
  const stable = from.replace(/[-_]?[0-9a-f]{8}-[0-9a-f-]{27}|[-_:]?\b(?=\w*\d)[a-z0-9]{12,}\b/gi, "").replace(/^[^\w]+|[^\w]+$/g, "");
  if (stable.length > 1) return stable.slice(0, 80);
  // Nothing to go by: describe it by its fields.
  const names = [...box.querySelectorAll(FIELD)].map((f) => (f.getAttribute("name") || f.getAttribute("type") || "field").replace(/[\d[\]]+/g, "")).slice(0, 6);
  return `form (${names.join(", ")})`.slice(0, 80);
}

export function readForm(box: Element): Filled | null {
  if (skip(box)) return null;
  let email: string | null = null;
  let phone: string | null = null;
  const fields = [...box.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(FIELD)];
  for (const el of fields) if (!email && emailField(el)) email = cleanEmail(el.value);
  // A field that is not called "email" but holds nothing except one.
  for (const el of fields) if (!email && el.tagName === "INPUT" && el.value.length < 120) email = cleanEmail(el.value);
  for (const el of fields) if (!phone && phoneField(el) && el.value.replace(/\D/g, "").length >= 7) phone = el.value;
  return email || phone ? { email, phone, form: { id: formName(box), page: location.pathname } } : null;
}

/** The form an element belongs to. Some page builders use no <form>, so then the nearest box with an email field. */
export function boxOf(el: Element): Element | null {
  const form = el.closest("form");
  if (form) return form;
  for (let up = el.parentElement, i = 0; up && up !== document.body && i < 8; up = up.parentElement, i++)
    if ([...up.querySelectorAll("input")].some(emailField)) return up;
  return null;
}
