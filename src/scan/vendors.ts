/**
 * Recognises the network calls that ad and analytics tags make, and reads
 * the account, the event and the values out of them.
 */

export type HitKind = "pageview" | "event" | "conversion" | "audience" | "load";

export type Hit = {
  vendor: VendorId;
  /** Account, pixel or property the hit was sent to. */
  account: string;
  event: string;
  kind: HitKind;
  /** Google Ads conversion label, LinkedIn conversion id, and so on. */
  label?: string;
  value?: string;
  currency?: string;
  orderId?: string;
  /** Google consent state as sent on the hit, for example "G111". */
  consent?: string;
  /** True when the call went to the site's own domain (server-side tagging). */
  firstParty?: boolean;
};

export type RawRequest = { url: string; method: string; body?: string | null };

type Rule = {
  id: string;
  name: string;
  group: "ads" | "analytics" | "email" | "other";
  match: (url: URL) => boolean;
  read: (url: URL, body: string) => Hit[];
};

const host = (url: URL, ...names: string[]) =>
  names.some((name) => url.hostname === name || url.hostname.endsWith(`.${name}`));

const text = (value: string | null | undefined) => (value ? value : undefined);

function fields(body: string): URLSearchParams {
  // Meta and others post multipart forms when the payload is long.
  if (body.includes("Content-Disposition: form-data")) {
    const out = new URLSearchParams();
    const parts = body.matchAll(/name="([^"]+)"\r?\n\r?\n([\s\S]*?)\r?\n--/g);
    for (const [, name, value] of parts) out.append(name!, value!);
    return out;
  }
  try {
    return new URLSearchParams(body);
  } catch {
    return new URLSearchParams();
  }
}

function json(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

const PAGE_EVENTS = new Set(["page_view", "pageview", "pageload", "page", "pagevisit", "page_visit"]);

function kindOf(event: string): HitKind {
  return PAGE_EVENTS.has(event.toLowerCase()) ? "pageview" : "event";
}

const RULES = [
  {
    id: "ga4",
    name: "Google Analytics 4",
    group: "analytics",
    // The path is the same on the site's own domain when tagging runs server-side.
    match: (url) => /\/g\/collect$/.test(url.pathname) && /^G-/.test(url.searchParams.get("tid") ?? ""),
    read: (url, body) => {
      const base = url.searchParams;
      const account = base.get("tid")!;
      const lines = body.trim() ? body.trim().split(/\r?\n/) : [""];
      const hits: Hit[] = [];
      for (const line of lines) {
        const own = new URLSearchParams(line);
        const event = own.get("en") ?? base.get("en");
        if (!event) continue;
        hits.push({
          vendor: "ga4",
          account,
          event,
          kind: kindOf(event),
          value: text(own.get("epn.value") ?? base.get("epn.value")),
          currency: text(own.get("cu") ?? base.get("cu")),
          orderId: text(own.get("ep.transaction_id") ?? base.get("ep.transaction_id")),
          consent: text(base.get("gcs")),
          firstParty: !host(url, "google-analytics.com", "analytics.google.com", "google.com", "doubleclick.net"),
        });
      }
      return hits;
    },
  },
  {
    id: "google_ads",
    name: "Google Ads",
    group: "ads",
    match: (url) =>
      (/\/pagead\/(1p-)?conversion\/\d+/.test(url.pathname) && host(url, "googleadservices.com", "google.com", "doubleclick.net")) ||
      /\/pagead\/(viewthroughconversion|1p-user-list)\/\d+/.test(url.pathname) ||
      (/\/ccm\/collect$/.test(url.pathname) && /^AW-/.test(url.searchParams.get("tid") ?? "")),
    read: (url) => {
      const q = url.searchParams;
      if (/\/ccm\/collect$/.test(url.pathname)) {
        const event = q.get("en") ?? "page_view";
        return [{ vendor: "google_ads", account: q.get("tid")!, event, kind: kindOf(event), consent: text(q.get("gcs")) }];
      }
      const id = url.pathname.match(/\/(\d+)\/?/)![1]!;
      const label = text(q.get("label"));
      const conversion = /\/(1p-)?conversion\//.test(url.pathname) && Boolean(label);
      const event = /(?:^|;)event=([^;]+)/.exec(q.get("data") ?? "")?.[1] ?? (conversion ? "conversion" : "remarketing");
      return [
        {
          vendor: "google_ads",
          account: `AW-${id}`,
          event,
          kind: conversion ? "conversion" : PAGE_EVENTS.has(event) ? "pageview" : "audience",
          label,
          value: text(q.get("value")),
          currency: text(q.get("currency_code")),
          orderId: text(q.get("oid")),
          consent: text(q.get("gcs")),
        },
      ];
    },
  },
  {
    id: "floodlight",
    name: "Campaign Manager 360",
    group: "ads",
    match: (url) => host(url, "fls.doubleclick.net", "ad.doubleclick.net") && /\/activity(i)?;/.test(url.pathname),
    read: (url) => {
      const get = (key: string) => new RegExp(`[;/]${key}=([^;]+)`).exec(url.pathname)?.[1];
      const event = [get("type"), get("cat")].filter(Boolean).join("/");
      return [{ vendor: "floodlight", account: get("src") ?? "", event, kind: "conversion", orderId: get("ord") }];
    },
  },
  {
    id: "meta",
    name: "Meta (Facebook and Instagram)",
    group: "ads",
    match: (url) => host(url, "facebook.com") && /^\/(privacy_sandbox\/pixel\/register\/)?tr(igger)?\/?$/.test(url.pathname),
    read: (url, body) => {
      const posted = fields(body);
      const get = (key: string) => text(url.searchParams.get(key) ?? posted.get(key));
      const account = get("id");
      const event = get("ev");
      if (!account || !event) return [];
      return [
        { vendor: "meta", account, event, kind: kindOf(event), value: get("cd[value]"), currency: get("cd[currency]"), orderId: get("cd[order_id]") },
      ];
    },
  },
  {
    id: "tiktok",
    name: "TikTok",
    group: "ads",
    match: (url) => host(url, "analytics.tiktok.com") && /\/api\/v\d\/(pixel|performance|event)/.test(url.pathname),
    read: (_url, body) => {
      const data = json(body) as { event?: string; context?: { pixel?: { code?: string } }; properties?: { value?: unknown; currency?: string } } | undefined;
      const account = data?.context?.pixel?.code;
      if (!account || !data?.event) return [];
      return [
        {
          vendor: "tiktok",
          account,
          event: data.event,
          kind: kindOf(data.event),
          value: data.properties?.value === undefined ? undefined : String(data.properties.value),
          currency: data.properties?.currency,
        },
      ];
    },
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    group: "ads",
    match: (url) => host(url, "px.ads.linkedin.com", "px4.ads.linkedin.com", "linkedin.com") && /^\/(collect|attribution_trigger|wa)\/?$/.test(url.pathname),
    read: (url) => {
      const account = url.searchParams.get("pid");
      if (!account) return [];
      const label = text(url.searchParams.get("conversionId"));
      return [{ vendor: "linkedin", account, event: label ? "conversion" : "page_view", kind: label ? "conversion" : "pageview", label }];
    },
  },
  {
    id: "pinterest",
    name: "Pinterest",
    group: "ads",
    match: (url) => host(url, "ct.pinterest.com") && /^\/(v3|user)\/?$/.test(url.pathname),
    read: (url) => {
      const account = url.searchParams.get("tid");
      const event = url.searchParams.get("event");
      if (!account || !event || event === "init") return [];
      return [{ vendor: "pinterest", account, event, kind: kindOf(event) }];
    },
  },
  {
    id: "microsoft_ads",
    name: "Microsoft Ads",
    group: "ads",
    match: (url) => host(url, "bat.bing.com", "bat.bing.net") && /^\/action(p)?\/0/.test(url.pathname),
    read: (url) => {
      const q = url.searchParams;
      const account = q.get("ti");
      if (!account) return [];
      const event = q.get("evt") === "pageLoad" ? "page_view" : (q.get("ea") ?? q.get("evt") ?? "event");
      return [{ vendor: "microsoft_ads", account, event, kind: kindOf(event), value: text(q.get("gv") ?? q.get("ev")), currency: text(q.get("gc")) }];
    },
  },
  {
    id: "snapchat",
    name: "Snapchat",
    group: "ads",
    match: (url) => host(url, "tr.snapchat.com", "tr6.snapchat.com") && /^\/(p|v\d\/.*events|gateway\/p)\/?$/.test(url.pathname),
    read: (url, body) => {
      const posted = fields(body);
      const data = json(body) as { pid?: string; ev?: string } | undefined;
      const account = url.searchParams.get("pid") ?? posted.get("pid") ?? data?.pid;
      const event = url.searchParams.get("ev") ?? posted.get("ev") ?? data?.ev;
      if (!account || !event) return [];
      return [{ vendor: "snapchat", account, event, kind: kindOf(event) }];
    },
  },
  {
    id: "reddit",
    name: "Reddit",
    group: "ads",
    match: (url) => host(url, "alb.reddit.com") && /^\/rp\.gif|^\/snoo\.gif/.test(url.pathname),
    read: (url) => {
      const account = url.searchParams.get("id");
      const event = url.searchParams.get("event") ?? "PageVisit";
      if (!account) return [];
      return [{ vendor: "reddit", account, event, kind: kindOf(event) }];
    },
  },
  {
    id: "x",
    name: "X (Twitter)",
    group: "ads",
    match: (url) => host(url, "analytics.twitter.com", "t.co", "analytics.x.com") && /\/i\/adsct/.test(url.pathname),
    read: (url) => {
      const account = url.searchParams.get("txn_id");
      if (!account) return [];
      const event = /"?([A-Za-z_-]+)"?/.exec(url.searchParams.get("events") ?? "")?.[1] ?? "page_view";
      return [{ vendor: "x", account, event, kind: kindOf(event) }];
    },
  },
  {
    id: "criteo",
    name: "Criteo",
    group: "ads",
    match: (url) => host(url, "criteo.com") && /\/event$/.test(url.pathname),
    read: (url) => {
      const account = url.searchParams.get("a");
      return account ? [{ vendor: "criteo", account, event: "page_view", kind: "pageview" }] : [];
    },
  },
  {
    id: "taboola",
    name: "Taboola",
    group: "ads",
    match: (url) => host(url, "trc.taboola.com", "trc-events.taboola.com") && /\/log\/3\/(unip|mark)/.test(url.pathname),
    read: (url) => {
      const account = url.pathname.split("/")[1]!;
      const event = url.searchParams.get("en") ?? "page_view";
      return [{ vendor: "taboola", account, event, kind: kindOf(event) }];
    },
  },
  {
    id: "outbrain",
    name: "Outbrain",
    group: "ads",
    match: (url) => host(url, "tr.outbrain.com") && /unifiedPixel/i.test(url.pathname),
    read: (url) => {
      const account = url.searchParams.get("marketerId") ?? "";
      const event = url.searchParams.get("name") ?? "PAGE_VIEW";
      return [{ vendor: "outbrain", account, event, kind: kindOf(event) }];
    },
  },
  {
    id: "klaviyo",
    name: "Klaviyo",
    group: "email",
    match: (url) => host(url, "klaviyo.com") && (/\/onsite\/js\/[A-Za-z0-9]{6}\//.test(url.pathname) || /\/client\/events/.test(url.pathname) || url.searchParams.has("company_id")),
    read: (url) => {
      const account = /\/onsite\/js\/([A-Za-z0-9]{6})\//.exec(url.pathname)?.[1] ?? url.searchParams.get("company_id");
      if (!account) return [];
      const event = /\/client\/events/.test(url.pathname) ? "event" : "load";
      return [{ vendor: "klaviyo", account, event, kind: event === "load" ? "load" : "event" }];
    },
  },
  {
    id: "hubspot",
    name: "HubSpot",
    group: "email",
    match: (url) => (host(url, "hubspot.com", "hsforms.com") && /__ptq\.gif|submissions/.test(url.pathname)),
    read: (url) => {
      const account = url.searchParams.get("a") ?? /\/(\d{5,})\//.exec(url.pathname)?.[1];
      if (!account) return [];
      const submitted = /submissions/.test(url.pathname) || url.searchParams.get("k") === "15";
      return [{ vendor: "hubspot", account, event: submitted ? "form_submit" : "page_view", kind: submitted ? "event" : "pageview" }];
    },
  },
  {
    id: "clarity",
    name: "Microsoft Clarity",
    group: "analytics",
    match: (url) => host(url, "clarity.ms") && /\/tag\//.test(url.pathname),
    read: (url) => [{ vendor: "clarity", account: url.pathname.split("/").pop()!, event: "load", kind: "load" }],
  },
] as const satisfies readonly (Omit<Rule, "read"> & { read: (url: URL, body: string) => unknown })[];

export type VendorId = (typeof RULES)[number]["id"];

export const VENDORS: Record<VendorId, { name: string; group: Rule["group"] }> = Object.fromEntries(
  RULES.map((rule) => [rule.id, { name: rule.name, group: rule.group }]),
) as Record<VendorId, { name: string; group: Rule["group"] }>;

/** Reads a request. `undefined` means it does not belong to a known vendor. */
export function readHits(request: RawRequest): Hit[] | undefined {
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return undefined;
  }
  for (const rule of RULES as readonly Rule[]) {
    if (rule.match(url)) return rule.read(url, request.body ?? "");
  }
  return undefined;
}
