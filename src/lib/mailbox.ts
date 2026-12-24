/** One mailbox can be written in many ways. These rules find the ways that every provider or Gmail itself documents. */
export interface Mailbox {
  /** As typed, in small letters. Mail goes here. */
  address: string;
  /** The same for every way of writing one mailbox. */
  box: string;
  domain: string;
  /** "maria.lopez84" becomes "aaaaa.aaaaa99": the pattern without the name. */
  shape: string;
}
/**
 * Providers where one mailbox has several addresses that everybody gets. Google: dots do not matter and googlemail.com is the same.
 * Proton: dots, hyphens and underscores do not matter, and the three domains share one name. Apple: older accounts have the same name at
 * me.com and mac.com. Yandex: a login has all its country domains, and a dot can be written as a hyphen.
 */
const SHARED: { domains: string[]; same: (name: string) => string }[] = [
  { domains: ["gmail.com", "googlemail.com"], same: (n) => n.replaceAll(".", "") },
  { domains: ["proton.me", "protonmail.com", "protonmail.ch", "pm.me"], same: (n) => n.replace(/[._-]/g, "") },
  { domains: ["icloud.com", "me.com", "mac.com"], same: (n) => n },
  { domains: ["yandex.com", "yandex.ru", "ya.ru", "yandex.by", "yandex.kz", "yandex.com.tr"], same: (n) => n.replaceAll(".", "-") },
];

export function readMailbox(typed: string): Mailbox | null {
  const address = typed.trim().toLowerCase();
  const m = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})$/.exec(address);
  if (!m || address.length > 254 || m[1]!.startsWith(".") || m[1]!.endsWith(".") || m[1]!.includes("..")) return null;
  const shared = SHARED.find((s) => s.domains.includes(m[2]!));
  const domain = shared?.domains[0] ?? m[2]!;
  const local = m[1]!.split("+")[0]!;
  if (!local) return null;
  const name = shared?.same(local) || local;
  return { address, box: `${name}@${domain}`, domain, shape: local.replace(/[a-z]/g, "a").replace(/\d/g, "9") };
}
/** "d…@gmail.com", enough for the owner to recognise it. */
export function veiled(address: string): string {
  const [name = "", domain = ""] = address.split("@");
  return `${name.slice(0, name.length > 3 ? 2 : 1)}…@${domain}`;
}
