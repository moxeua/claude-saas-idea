/**
 * The script a customer puts on their website. It remembers which ad a visitor came from, and when that visitor sends a
 * form it turns their email and phone into one-way codes here, in their own browser, and sends only the codes.
 * It never changes the page, never slows a form down, and never sends a name, an email or a phone number.
 */
import { boxOf, emailField, formName, readForm, type Filled } from "./forms";
import { cleanEmail, cleanPhone, googleEmail } from "./people";
import { sha256 } from "./sha256";
import { CLICK_IDS, readArrival, remember, type Memory } from "./touch";

type Command = ["lead", { email?: string; phone?: string; form?: string }] | ["consent", boolean];
type Api = ((...command: Command) => void) & { q?: Command[]; ready?: boolean };
declare global { interface Window { clickstub?: Api } }

const NAME = "_clickstub";
const tag = document.currentScript as HTMLScriptElement | null;

function start(key: string, home: string, dial: string, waits: boolean) {
  const now = Date.now();
  let allowed = !waits;
  const queued: (() => void)[] = [];

  /* Memory: a cookie on the whole domain, so shop.example.com and example.com share it, and a copy in case it is lost. */
  const read = (): Memory => {
    for (const text of [document.cookie.split("; ").find((c) => c.startsWith(`${NAME}=`))?.slice(NAME.length + 1), stored()])
      try { if (text) { const m = JSON.parse(decodeURIComponent(text)) as Memory; if (m.k) return m; } } catch { /* try the copy */ }
    return { k: {} };
  };
  const stored = () => { try { return localStorage.getItem(NAME); } catch { return null; } };
  const write = (memory: Memory) => {
    const text = encodeURIComponent(JSON.stringify(memory));
    try { localStorage.setItem(NAME, text); } catch { /* storage is blocked */ }
    if (text.length > 3800) return;
    const parts = location.hostname.split(".");
    // The widest domain the browser accepts: it refuses "co.uk" and takes "example.co.uk".
    for (let i = parts.length - 2; i >= 0; i--) {
      document.cookie = `${NAME}=${text}; domain=.${parts.slice(i).join(".")}; path=/; max-age=7776000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
      if (document.cookie.includes(`${NAME}=${text}`)) return;
    }
    document.cookie = `${NAME}=${text}; path=/; max-age=7776000; samesite=lax`;
  };
  // Read the address now: some sites clean it a moment later.
  const arrival = readArrival(location.href, document.referrer, now);
  let memory: Memory = { k: {} };
  const settle = () => { memory = remember(read(), arrival, now); if (memory.l) write(memory); };

  const post = (body: object) => {
    const text = JSON.stringify({ k: key, v: 1, ...body });
    // Plain text: no permission round trip first, and the browser finishes it after the page is gone.
    if (!navigator.sendBeacon?.(`${home}/api/in`, text)) void fetch(`${home}/api/in`, { method: "POST", body: text, keepalive: true, mode: "no-cors" }).catch(() => {});
  };

  const cookie = (name: string) => document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
  const sent = new Map<string, number>();
  const lead = (filled: Filled, how: string) => {
    const phone = filled.phone && cleanPhone(filled.phone, dial);
    if (!filled.email && !phone) return;
    const people = {
      ...(filled.email && { e: sha256(filled.email), g: sha256(googleEmail(filled.email)) }),
      ...(phone && { p: sha256(phone), q: sha256(`+${phone}`) }),
    };
    const same = `${people.e ?? people.p}`;
    if (Date.now() - (sent.get(same) ?? 0) < 10_000) return;
    sent.set(same, Date.now());
    const go = () => post({ e: "lead", ...people, m: memory, f: filled.form, h: how, a: waits ? "granted" : "unknown", ...(cookie("_fbp") && { b: cookie("_fbp") }), ...(cookie("_fbc") && { c: cookie("_fbc") }) });
    if (allowed) go(); else queued.push(go);
  };

  /* 1. Forms that say they were sent. */
  const watched = new WeakSet<EventTarget>();
  const watch = (root: Window | Document | ShadowRoot) => {
    if (watched.has(root)) return;
    watched.add(root);
    root.addEventListener("submit", (event) => {
      const box = event.composedPath()[0];
      if (box instanceof Element || (box as Element | undefined)?.nodeType === 1) { const filled = readForm(box as Element); if (filled) lead(filled, "submit"); }
    }, true);
    root.addEventListener("click", (event) => pressed(event.composedPath()[0] as Element), true);
  };
  /* 2. Forms sent by a plain button. A press alone proves nothing, so wait until the form empties, goes away or the page changes. */
  const pressed = (target: Element) => {
    const button = target?.closest?.("button,input[type=button],input[type=submit],[role=button],a[class*=btn i],a[class*=button i]");
    const box = button && boxOf(button);
    if (!box) return;
    const filled = readForm(box);
    if (!filled) return;
    const began = Date.now();
    const gone = () => {
      if (!box.isConnected) return true;
      const rect = box.getBoundingClientRect();
      return rect.width * rect.height === 0 || !readForm(box);
    };
    const done = () => { clearInterval(timer); removeEventListener("pagehide", left); };
    const left = () => { done(); lead(filled, "button"); };
    const timer = setInterval(() => {
      if (sent.has(filled.email ? sha256(filled.email) : "")) done();
      else if (gone()) left();
      else if (Date.now() - began > 15_000) done();
    }, 250);
    addEventListener("pagehide", left);
  };
  watch(window);
  // A form inside a web component or a frame of the same site keeps its events to itself: meet it when someone types in it.
  addEventListener("focusin", (event) => { const root = (event.composedPath()[0] as Element | undefined)?.getRootNode(); if (root instanceof ShadowRoot) watch(root); }, true);
  const frames = () => document.querySelectorAll("iframe").forEach((f) => { try { if (f.contentDocument?.body) watch(f.contentDocument); } catch { /* another company's frame */ } });

  /* 3. Form tools that live in their own frame and tell the page what was sent. */
  addEventListener("message", (event) => {
    let data = event.data as Record<string, unknown> | string | null;
    if (typeof data === "string" && data.startsWith("{")) try { data = JSON.parse(data) as Record<string, unknown>; } catch { return; }
    if (!data || typeof data !== "object") return;
    const host = (() => { try { return new URL(event.origin).hostname; } catch { return ""; } })();
    const values: string[] = [];
    let name = "";
    if (data.type === "hsFormCallback" && data.eventName === "onFormSubmit" && Array.isArray(data.data)) {
      name = `HubSpot ${String(data.id ?? "form").slice(0, 40)}`;
      for (const f of data.data as { value?: unknown }[]) values.push(String(f.value ?? ""));
    } else if (data.event === "Tally.FormSubmitted" && /(^|\.)tally\.so$/.test(host)) {
      const payload = data.payload as { formName?: string; fields?: { answer?: { value?: unknown } }[] } | undefined;
      name = `Tally ${payload?.formName ?? "form"}`.slice(0, 80);
      for (const f of payload?.fields ?? []) values.push(String(f.answer?.value ?? ""));
    } else return;
    const email = values.map(cleanEmail).find(Boolean) ?? null;
    if (email) lead({ email, phone: null, form: { id: name, page: location.pathname } }, "embed");
  });
  // HubSpot's newer forms sit in the page and announce themselves.
  addEventListener("hs-form-event:on-submission:success", (event) => {
    const forms = (window as unknown as { HubSpotFormsV4?: { getFormFromEvent(e: Event): { getFormFieldValues(): Promise<{ value: unknown }[]> } | undefined } }).HubSpotFormsV4;
    const id = (event as CustomEvent<{ formId?: string }>).detail?.formId ?? "form";
    void forms?.getFormFromEvent(event)?.getFormFieldValues().then((fields) => {
      const email = fields.map((f) => cleanEmail(String(f.value ?? ""))).find(Boolean) ?? null;
      if (email) lead({ email, phone: null, form: { id: `HubSpot ${id}`, page: location.pathname } }, "embed");
    }).catch(() => {});
  });

  /* 4. Once per visit and page: "this form was here". That is how a form that quietly breaks gets noticed. */
  const seen = () => {
    frames();
    const forms = [...new Set([...document.querySelectorAll("input")].filter(emailField).map(boxOf).filter((b) => b !== null))].slice(0, 5).map(formName);
    if (!forms.length || !allowed) return;
    const mark = `${NAME}:${location.pathname}`;
    try { if (sessionStorage.getItem(mark)) return; sessionStorage.setItem(mark, "1"); } catch { return; }
    post({ e: "seen", p: location.pathname, f: forms, a: memory.l?.c ? CLICK_IDS[memory.l.c] : undefined });
  };
  if (allowed) settle();
  const later = () => setTimeout(seen, 2500);
  if (document.readyState === "complete") later(); else addEventListener("load", later);

  /* Consent: the site says yes itself, or through Google's consent mode, which most cookie banners speak. */
  const consent = (yes: boolean) => {
    if (yes === allowed) return;
    allowed = yes;
    if (yes) { settle(); queued.splice(0).forEach((go) => go()); later(); }
    else { queued.length = 0; try { localStorage.removeItem(NAME); } catch { /* blocked */ } }
  };
  if (waits) {
    const google = (entry: unknown) => {
      const [word, , choice] = Array.from((entry ?? []) as ArrayLike<unknown>);
      const picked = (choice as Record<string, string> | undefined)?.ad_storage;
      if (word === "consent" && picked) consent(picked === "granted");
    };
    const layer = ((window as unknown as { dataLayer?: unknown[] }).dataLayer ??= []);
    layer.forEach(google);
    const push = layer.push.bind(layer);
    layer.push = (...entries: unknown[]) => { entries.forEach(google); return push(...entries); };
  }

  const api: Api = (...command) => {
    if (command[0] === "consent") consent(command[1]);
    else {
      const email = command[1].email ? cleanEmail(command[1].email) : null;
      lead({ email, phone: command[1].phone ?? null, form: { id: command[1].form ?? "sent by the site", page: location.pathname } }, "code");
    }
  };
  const waiting = window.clickstub?.q ?? [];
  api.ready = true;
  window.clickstub = api;
  // The snippet queues `arguments` objects, which only look like arrays.
  waiting.forEach((command) => api(...(Array.prototype.slice.call(command) as Command)));
}

const key = tag?.dataset.site;
if (key && !window.clickstub?.ready) start(key, new URL(tag!.src).origin, tag!.dataset.country ?? "1", tag!.dataset.consent === "wait");

export {};
