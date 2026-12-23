import { distance, tidy } from "./text";

const FREE = new Set(
  `gmail.com googlemail.com ymail.com rocketmail.com aol.com aim.com icloud.com me.com mac.com msn.com
  passport.com protonmail.com proton.me pm.me tutanota.com tutanota.de tuta.io tuta.com fastmail.com fastmail.fm hey.com
  mail.com email.com usa.com post.com consultant.com engineer.com myself.com inbox.com hushmail.com zoho.com zohomail.com zohomail.in
  yandex.com yandex.ru ya.ru mail.ru bk.ru list.ru inbox.ru internet.ru rambler.ru
  qq.com foxmail.com 163.com 126.com yeah.net sina.com sina.cn sohu.com 139.com 189.cn aliyun.com 21cn.com tom.com
  naver.com hanmail.net daum.net nate.com kakao.com
  rediffmail.com rediff.com sify.com
  web.de freenet.de t-online.de arcor.de gmx.at gmx.ch
  orange.fr wanadoo.fr free.fr sfr.fr laposte.net neuf.fr bbox.fr numericable.fr
  libero.it virgilio.it tiscali.it alice.it tin.it tim.it
  telefonica.net terra.es
  uol.com.br bol.com.br terra.com.br ig.com.br globo.com globomail.com
  seznam.cz email.cz centrum.cz post.cz atlas.cz
  wp.pl o2.pl onet.pl onet.eu interia.pl op.pl poczta.fm
  abv.bg mail.bg dir.bg freemail.hu citromail.hu ukr.net i.ua meta.ua bigmir.net
  telenet.be skynet.be ziggo.nl home.nl planet.nl kpnmail.nl hetnet.nl xs4all.nl upcmail.nl
  bluewin.ch hispeed.ch
  btinternet.com btopenworld.com virginmedia.com ntlworld.com blueyonder.co.uk sky.com talktalk.net tiscali.co.uk
  comcast.net verizon.net att.net sbcglobal.net bellsouth.net cox.net charter.net earthlink.net optonline.net roadrunner.com
  rr.com frontier.com windstream.net centurylink.net juno.com netzero.net twc.com suddenlink.net ptd.net
  rogers.com shaw.ca sympatico.ca bell.net telus.net videotron.ca cogeco.ca
  bigpond.com bigpond.net.au optusnet.com.au iinet.net.au tpg.com.au westnet.com.au
  xtra.co.nz slingshot.co.nz walla.co.il walla.com bezeqint.net netvision.net.il 012.net.il
  mweb.co.za webmail.co.za vodamail.co.za telkomsa.net
  docomo.ne.jp ezweb.ne.jp softbank.ne.jp nifty.com excite.co.jp
  duck.com simplelogin.com skiff.com mailfence.com runbox.com lycos.com excite.com bigfoot.com netscape.net
  maktoob.com windowslive.com`
    .split(/\s+/)
    .filter(Boolean),
);
/** Providers that use one brand across many country endings. */
const FREE_BRANDS = /^(?:yahoo|hotmail|outlook|live|gmx|msn|aol|yandex|icloud|protonmail|googlemail)\.(?:[a-z]{2,3})(?:\.[a-z]{2})?$/;

export function isFreeMailbox(domain: string): boolean {
  return FREE.has(domain) || FREE_BRANDS.test(domain);
}

const SHARED = new Set(
  `info information contact contactus hello hi office admin administrator administration webmaster postmaster hostmaster
  sales marketing support help helpdesk service services customerservice customercare accounts accounting billing finance invoices
  hr jobs careers recruitment recruiting team mail email enquiries enquiry inquiries inquiry general reception press media news
  newsletter noreply no-reply donotreply do-not-reply abuse privacy legal purchasing orders order it itsupport kontakt buero
  empfang verkauf vertrieb commercial comptabilite accueil secretariat contacto ventas informacion vendite amministrazione`
    .split(/\s+/)
    .filter(Boolean),
);
export function isSharedInbox(local: string): boolean {
  return SHARED.has(local.toLowerCase().replace(/[._]/g, "")) || SHARED.has(local.toLowerCase());
}

const LOCAL = /^[a-z0-9!#$%&'*+/=?^_`{|}~\-\u00c0-\u024f]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~\-\u00c0-\u024f]+)*$/i;
const LABEL = /^[a-z0-9\u00a1-\uffff](?:[a-z0-9\-\u00a1-\uffff]{0,61}[a-z0-9\u00a1-\uffff])?$/i;

export function parseEmail(value: string): { local: string; domain: string } | null {
  if (value.length > 254) return null;
  const at = value.lastIndexOf("@");
  if (at < 1 || at > 64) return null;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1).toLowerCase();
  if (!LOCAL.test(local)) return null;
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l))) return null;
  const tld = labels[labels.length - 1]!;
  if (tld.length < 2 || /^\d+$/.test(tld)) return null;
  return { local, domain };
}

/** Removes wrappers that come from copy and paste. Never guesses. */
export function cleanEmail(raw: string): string {
  let v = tidy(raw).replace(/^mailto:/i, "");
  const wrapped = /<([^<>\s]+@[^<>\s]+)>/.exec(v);
  if (wrapped) v = wrapped[1]!;
  v = v.replace(/^[\s"'<(\[]+|[\s"'>)\].,;:]+$/g, "");
  return v.replace(/\s+/g, "").toLowerCase();
}

const COMMON = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "aol.com"];
const BAD_TLDS: Record<string, string> = { con: "com", cmo: "com", ocm: "com", comm: "com", coom: "com", cpm: "com", vom: "com", xom: "com", nett: "net", ogr: "org", orgg: "org" };

/** A likely intended address, or null. Shown to a person, never applied automatically. */
export function suggestEmail(local: string, domain: string): string | null {
  const labels = domain.split(".");
  const tld = labels[labels.length - 1]!;
  if (BAD_TLDS[tld]) return `${local}@${[...labels.slice(0, -1), BAD_TLDS[tld]].join(".")}`;
  if (COMMON.includes(domain) || isFreeMailbox(domain)) return null;
  for (const known of COMMON) {
    const name = known.split(".")[0]!;
    const own = labels[0]!;
    const swapped = own.length === name.length && [...own].sort().join("") === [...name].sort().join("");
    if (labels.length === 2 && own.length > 3 && distance(domain, known, 2) <= (name.length > 5 || swapped ? 2 : 1)) return `${local}@${known}`;
  }
  return null;
}

const SECOND_LEVEL = new Set(["co", "com", "net", "org", "gov", "edu", "ac", "ltd", "plc", "or", "ne", "go", "gob", "gouv", "nhs", "sch", "id", "in"]);

/** The part of a domain a company registers: "mail.acme.co.uk" becomes "acme.co.uk". */
export function registrable(domain: string): string {
  const labels = domain.toLowerCase().split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const tld = labels[labels.length - 1]!;
  const second = labels[labels.length - 2]!;
  const keep = tld.length === 2 && SECOND_LEVEL.has(second) ? 3 : 2;
  return labels.slice(-keep).join(".");
}

/** Accepts "https://www.acme.com/about" or "acme.com". */
export function cleanDomain(raw: string): string | null {
  let v = tidy(raw).toLowerCase();
  if (!v) return null;
  if (v.includes("@")) v = v.slice(v.lastIndexOf("@") + 1);
  v = v.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").replace(/^\/\//, "").replace(/[/?#:].*$/, "").replace(/^www\d?\./, "").replace(/\.+$/, "");
  const labels = v.split(".");
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l)) || /^\d+$/.test(labels[labels.length - 1]!)) return null;
  return v;
}
