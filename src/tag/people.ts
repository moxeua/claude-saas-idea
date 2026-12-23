/**
 * How each ad platform wants an email or a phone number written before it is turned into a code. The website tag and
 * the server both use this file, so the same person always gives the same code.
 *
 * Meta, TikTok, LinkedIn: trimmed, lower case. https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/customer-information-parameters
 * Google: the same, and for gmail.com and googlemail.com the dots and anything after "+" go.
 * https://developers.google.com/data-manager/api/devguides/concepts/formatting
 */
export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@,;<>()"]+@[^\s@,;<>()"]+\.[a-z0-9-]{2,}$/.test(email) ? email : null;
}

export function googleEmail(email: string): string {
  const [name = "", domain = ""] = email.split("@");
  if (domain !== "gmail.com" && domain !== "googlemail.com") return email;
  return `${name.split("+")[0]!.replaceAll(".", "")}@${domain}`;
}

/** Digits with the country code and no plus sign: 14155550123. `dial` is the country code to assume when none is written. */
export function cleanPhone(raw: string, dial: string): string | null {
  const text = raw.trim();
  if (!/^[+\d\s().\-/]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, "");
  const code = dial.replace(/\D/g, "");
  if (text.startsWith("+")) { /* complete as written */ }
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (!code) return null;
  else if (code === "1") digits = digits.length === 11 && digits.startsWith("1") ? digits : `1${digits}`;
  else if (digits.startsWith(code) && digits.length >= code.length + 8 && !digits.startsWith("0")) { /* code already there */ }
  else digits = code + digits.replace(/^0+/, "");
  if (code === "1" && digits.startsWith("1") && digits.length !== 11) return null;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}
