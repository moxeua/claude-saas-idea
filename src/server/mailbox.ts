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
const GMAIL = new Set(["gmail.com", "googlemail.com"]);

export function readMailbox(typed: string): Mailbox | null {
  const address = typed.trim().toLowerCase();
  const m = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})$/.exec(address);
  if (!m || address.length > 254 || m[1]!.startsWith(".") || m[1]!.endsWith(".") || m[1]!.includes("..")) return null;
  const gmail = GMAIL.has(m[2]!);
  const domain = gmail ? "gmail.com" : m[2]!;
  const local = m[1]!.split("+")[0]!;
  if (!local) return null;
  const name = gmail ? local.replace(/\./g, "") : local;
  return { address, box: `${name}@${domain}`, domain, shape: local.replace(/[a-z]/g, "a").replace(/\d/g, "9") };
}
/** "d…@gmail.com", enough for the owner to recognise it. */
export function veiled(address: string): string {
  const [name = "", domain = ""] = address.split("@");
  return `${name.slice(0, name.length > 3 ? 2 : 1)}…@${domain}`;
}
