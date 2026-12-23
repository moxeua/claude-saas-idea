/**
 * Reads a published Google Tag Manager container. The file every visitor's
 * browser downloads (gtm.js) holds the live version number and every tag,
 * so no account access is needed.
 */

export type ContainerTag = {
  id: string;
  /** Tag Manager's own type name, for example "__awct". */
  type: string;
  name: string;
  vendor?: string;
  account?: string;
  event?: string;
  label?: string;
  paused: boolean;
  /** Everything about the tag, used to notice edits. */
  fingerprint: string;
};

export type Container = { id: string; version: string; tags: ContainerTag[] };

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type RawTag = { function: string; tag_id?: number; [key: string]: Json | undefined };

const TYPE_NAMES: Record<string, { name: string; vendor?: string }> = {
  __awct: { name: "Google Ads conversion", vendor: "google_ads" },
  __awud: { name: "Google Ads user data", vendor: "google_ads" },
  __awj: { name: "Google Ads calls from website", vendor: "google_ads" },
  __sp: { name: "Google Ads remarketing", vendor: "google_ads" },
  __gclidw: { name: "Conversion linker", vendor: "google_ads" },
  __gaawe: { name: "GA4 event", vendor: "ga4" },
  __gaawc: { name: "GA4 configuration", vendor: "ga4" },
  __googtag: { name: "Google tag" },
  __flc: { name: "Floodlight counter", vendor: "floodlight" },
  __fls: { name: "Floodlight sales", vendor: "floodlight" },
  __baut: { name: "Microsoft Ads", vendor: "microsoft_ads" },
  __bzi: { name: "LinkedIn Insight", vendor: "linkedin" },
  __pntr: { name: "Pinterest", vendor: "pinterest" },
  __twitter_website_tag: { name: "X (Twitter)", vendor: "x" },
  __hjtc: { name: "Hotjar" },
  __crto: { name: "Criteo", vendor: "criteo" },
  __html: { name: "Custom HTML" },
  __img: { name: "Custom image" },
  __ua: { name: "Universal Analytics (retired by Google)" },
};

/** Listeners and helpers Tag Manager adds by itself. They are not tags a person made. */
const INTERNAL = /^__(lcl|fsl|sdl|evl|hl|cl|jel|tl|ytl|tg|zone|e|c|v|u|r|dlm|fil)$/;

function objectAt(source: string, start: number): string | undefined {
  let depth = 0;
  let quote = false;
  for (let i = start; i < source.length; i++) {
    const c = source[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === '"') quote = false;
    } else if (c === '"') quote = true;
    else if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  return undefined;
}

const HTML_VENDORS: [RegExp, string, string][] = [
  [/fbq\s*\(|connect\.facebook\.net/, "meta", "Meta pixel"],
  [/ttq\.|analytics\.tiktok\.com/, "tiktok", "TikTok pixel"],
  [/snaptr\s*\(/, "snapchat", "Snapchat pixel"],
  [/pintrk\s*\(/, "pinterest", "Pinterest tag"],
  [/uetq|bat\.bing/, "microsoft_ads", "Microsoft Ads tag"],
  [/_linkedin_partner_id|snap\.licdn/, "linkedin", "LinkedIn Insight tag"],
  [/rdt\s*\(/, "reddit", "Reddit pixel"],
  [/twq\s*\(/, "x", "X pixel"],
  [/gtag\s*\(\s*\\?['"]event\\?['"]\s*,\s*\\?['"]conversion/, "google_ads", "Google Ads conversion (custom HTML)"],
  [/clarity\.ms/, "clarity", "Microsoft Clarity"],
  [/hotjar/, "", "Hotjar"],
];

function str(value: Json | undefined): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return undefined;
}

function describe(raw: RawTag): ContainerTag {
  const paused = raw.function === "__paused";
  const type = paused ? `__${str(raw.vtp_originalTagType) ?? "unknown"}` : raw.function;
  const known = TYPE_NAMES[type];
  let name = known?.name ?? (type.startsWith("__cvt") ? "Template tag" : type.replace(/^__/, ""));
  let vendor = known?.vendor;
  const html = JSON.stringify(raw.vtp_html ?? "");
  if (type === "__html") {
    const found = HTML_VENDORS.find(([pattern]) => pattern.test(html));
    if (found) [, vendor, name] = found;
  }
  const account =
    str(raw.vtp_conversionId) ?? str(raw.vtp_measurementIdOverride) ?? str(raw.vtp_measurementId) ?? str(raw.vtp_tagId) ??
    str(raw.vtp_tagID) ?? str(raw.vtp_pixelId) ?? str(raw.vtp_id) ?? str(raw.vtp_uetqName);
  return {
    id: String(raw.tag_id ?? ""),
    type,
    name,
    vendor: vendor || undefined,
    account,
    event: str(raw.vtp_eventName) ?? str(raw.vtp_eventType),
    label: str(raw.vtp_conversionLabel),
    paused,
    fingerprint: JSON.stringify(raw),
  };
}

export function readContainer(id: string, source: string): Container | undefined {
  const at = source.search(/\{\s*"resource"\s*:/);
  if (at < 0) return undefined;
  const block = objectAt(source, at);
  if (!block) return undefined;
  let data: { resource?: { version?: string; tags?: RawTag[] } };
  try {
    // Tag Manager writes some characters as \x26, which JSON does not allow.
    data = JSON.parse(block.replace(/\\(?:x([0-9a-fA-F]{2})|([\s\S]))/g, (all, hex) => (hex ? `\\u00${hex}` : all === "\\'" ? "'" : all)));
  } catch {
    return undefined;
  }
  const tags = (data.resource?.tags ?? []).filter((tag) => typeof tag?.function === "string" && !INTERNAL.test(tag.function));
  return { id, version: String(data.resource?.version ?? ""), tags: tags.map(describe) };
}
