import type { JobFunction, Seniority } from "./types";
import { plain, tidy } from "./text";

/**
 * Job titles are read with rules, not a model, so the same title always gives
 * the same answer and the answer can be explained to a client.
 */

const EXPAND: Record<string, string> = {
  dir: "director", dirs: "director", direktor: "director", directeur: "director", directrice: "director", direttore: "director", direttrice: "director", diretor: "director", diretora: "director", directora: "director", direktorin: "director",
  mgr: "manager", mngr: "manager", mgmt: "management", mgt: "management", gerente: "manager", gestionnaire: "manager", responsable: "manager", responsabile: "manager", jefe: "manager", jefa: "manager", teamleiter: "manager", abteilungsleiter: "head",
  leiter: "head", leiterin: "head", hoofd: "head", chef: "chef",
  sr: "senior", snr: "senior", jr: "junior", jnr: "junior", asst: "assistant", assoc: "associate", exec: "executive", coord: "coordinator", spec: "specialist", rep: "representative",
  eng: "engineering", engr: "engineer", engg: "engineering", mktg: "marketing", mkt: "marketing", mkting: "marketing", acct: "account", acctg: "accounting", ops: "operations", oper: "operations", admin: "administration", tech: "technology", technical: "technical",
  info: "information", sys: "systems", dev: "development", biz: "business", bus: "business", hse: "safety", ehs: "safety", infosec: "information security", cybersecurity: "security", cyber: "security",
  bdm: "business development manager", bde: "business development executive", proc: "procurement", purch: "purchasing", mfg: "manufacturing", mfr: "manufacturing", dept: "department", corp: "corporate", intl: "international", natl: "national", reg: "regional", svcs: "services", svc: "service",
  vorstand: "chief", geschaftsfuhrer: "managing director", geschaeftsfuehrer: "managing director", geschaftsfuhrerin: "managing director", geschaftsleiter: "managing director", gerant: "managing director", pdg: "ceo", inhaber: "owner", inhaberin: "owner", proprietaire: "owner", dueno: "owner", propietario: "owner", eigenaar: "owner", socio: "partner",
  "co-founder": "founder", cofounder: "founder", proprietor: "owner", chairman: "chair", chairwoman: "chair", chairperson: "chair", sysadmin: "systems administrator",
};

const CHIEF: Record<string, JobFunction[]> = {
  ceo: ["general"], cfo: ["finance"], cio: ["it"], cto: ["it", "engineering"], coo: ["operations"], cmo: ["marketing"], cro: ["sales"], cso: ["security"], ciso: ["security", "it"],
  cdo: ["data"], cpo: ["product"], chro: ["hr"], cco: ["sales"], cxo: ["general"], clo: ["legal"], cao: ["finance"], cbo: ["general"], cino: ["product"], cdio: ["it"], cno: ["healthcare"], cpto: ["product", "engineering"],
};

const CHIEF_PATTERNS = Object.entries(CHIEF).map(([abbr, functions]) => ({ abbr, functions, pattern: new RegExp(`\\b${abbr}\\b`) }));

const FUNCTION_WORDS: [JobFunction, RegExp][] = [
  ["security", /\b(?:information security|security (?!guard|officer$)|security$|infosec|soc analyst|threat|penetration|identity and access|iam|grc)\b/],
  ["it", /\b(?:it|ict|i t|information technology|information systems|information management|mis|infrastructure|network|networks|networking|systems (?:administrat\w+|analyst|engineer|manager)|system administrat\w+|help ?desk|service desk|desktop|cloud|technology|technologies|technical (?:services|support|operations)|digital (?:transformation|workplace)|applications?|information services|chief information officer|erp|sap|salesforce|sharepoint|database|dba|enterprise architect\w*|solutions? architect|computer|middleware|end user|telecom\w*|informatik|informatique|sistemas|informatica)\b/],
  ["engineering", /\b(?:engineer|engineers|engineering|developer|developers|software|devops|sre|site reliability|programmer|firmware|mechanical|electrical|r and d|research and development|full ?stack|front ?end|back ?end|architect)\b/],
  ["data", /\b(?:data|analytics|business intelligence|bi|machine learning|artificial intelligence|ai|statistic\w*|insights?|data scien\w+)\b/],
  ["product", /\b(?:product|products)\b/],
  ["marketing", /\b(?:marketing|brand|branding|communications?|content|seo|sem|ppc|demand generation|demand gen|growth|public relations|pr|advertising|social media|campaigns?|events?|media|copywriter|field marketing|ecommerce|e commerce|creative)\b/],
  ["sales", /\b(?:sales|business development|bdr|sdr|account (?:executive|manager|director)|key accounts?|revenue|partnerships?|channel|alliances|commercial|territory|inside sales|presales|pre sales|vente|vertrieb|ventas)\b/],
  ["finance", /\b(?:finance|financial|accounting|accountants?|controller|comptroller|treasur\w+|audit\w*|payroll|tax|accounts (?:payable|receivable)|bookkeep\w+|budget\w*|fp and a|credit|investment\w*|billing|finanz\w*|finanzas)\b/],
  ["hr", /\b(?:hr|human resources?|people|talent|recruit\w*|recruiting|personnel|benefits|compensation|learning and development|l and d|training|workforce|employee (?:relations|experience|engagement)|diversity|hrbp|rrhh|personal(?:leiter|wesen))\b/],
  ["supply_chain", /\b(?:supply chain|procurement|purchasing|buyer|sourcing|logistics?|warehouse|inventory|distribution|category manager|vendor management|materials?|shipping|transportation|fleet|einkauf|compras|achats)\b/],
  ["legal", /\b(?:legal|counsel|attorney|lawyer|solicitor|paralegal|compliance|privacy|regulatory|contracts?|litigation|barrister|dpo|data protection)\b/],
  ["support", /\b(?:customer (?:service|support|success|care|experience)|client (?:service|services|success)|support|contact cent(?:er|re)|call cent(?:er|re)|cx)\b/],
  ["healthcare", /\b(?:nurs\w+|physicians?|doctor|clinical|clinic|medical|patient|pharmac\w+|surgeon|surgical|therap\w+|health ?care|health information|hospital|dental|dentist|radiolog\w+|laborator\w+|rn|care coordinator|practice manager|epidemiolog\w+)\b/],
  ["education", /\b(?:teacher|professor|principal of|school|faculty|dean|lecturer|curriculum|academic|instructor|superintendent|provost|education\w*|student (?:affairs|services)|librarian|tutor)\b/],
  ["research", /\b(?:research\w*|scientist|r and d|science)\b/],
  ["design", /\b(?:design\w*|ux|ui|user experience|graphic|art director|creative director)\b/],
  ["facilities", /\b(?:facilit(?:y|ies)|maintenance|real estate|property|building|buildings|workplace|safety|environmental health|construction|plant)\b/],
  ["operations", /\b(?:operations?|operational|process|continuous improvement|lean|six sigma|project|projects|program|programs|programme|pmo|production|manufacturing|quality|business (?:process|transformation|excellence)|transformation|general manager|plant manager|office manager|scrum|delivery|store manager|branch manager)\b/],
  ["admin", /\b(?:administrative|secretary|receptionist|executive assistant|personal assistant|office (?:administrat\w+|assistant|manager|coordinator)|clerk|assistant to)\b/],
  ["general", /\b(?:managing director|general manager|president(?! of)|strategy|strategic|corporate development|chief of staff|country manager|executive director)\b/],
];

const LOOSE_IT = /(^|[\s,/|&(-])IT($|[\s,/|&)-])/;

export interface TitleReading {
  text: string;
  seniority: Seniority | null;
  functions: JobFunction[];
  /** Set when a person should confirm the reading, with the reason. */
  doubt: string | null;
}

function normaliseTitle(raw: string): string {
  const words = plain(raw.replace(/\bV\.\s?P\.?/gi, "VP").replace(/\bI\.\s?T\.?(?=\W|$)/g, "IT").replace(/\bC\.\s?([A-Z])\.\s?O\.?/g, "C$1O")).split(" ");
  return words
    .map((w) => EXPAND[w] ?? w)
    .join(" ")
    .replace(/\bco (?=founder|owner|chair|ceo)/g, "")
    .replace(/\bvice pres(?:ident)?\b/g, "vp")
    .replace(/\bvice president\b/g, "vp")
    .replace(/\b(?:senior|executive|group|corporate) vp\b/g, "vp")
    .replace(/\b(?:svp|evp|gvp|rvp|avp|avicepresident|sevp)\b/g, "vp")
    .replace(/\b(?:assistant|associate) vp\b/g, "vp");
}

function readSeniority(t: string): { level: Seniority | null; doubt: string | null } {
  if (/\b(?:former|ex|retired|previously|formerly)\b/.test(t)) return { level: null, doubt: "the title says the person no longer holds the role" };
  if (/\b(?:unemployed|seeking|looking for|between jobs|job seeker)\b/.test(t)) return { level: null, doubt: "the title does not describe a job" };
  if (/\b(?:student|candidate|intern|internship|trainee|apprentice|graduate (?:trainee|assistant)|working student|werkstudent|praktikant)\b/.test(t)) return { level: "entry", doubt: null };
  if (/\b(?:executive|personal|administrative|administration) assistant\b|\bassistant to\b|\bsecretary to\b|\bpa to\b/.test(t)) return { level: "entry", doubt: null };
  const office = t.replace(/\boffice of the (?:ceo|cfo|cio|cto|president|chief \w+ officer|chief)\b/g, " ").replace(/ +/g, " ").trim();
  if (office !== t) return office ? readSeniority(office) : { level: null, doubt: "the title names an office, not a rank" };
  if (/^(?:executive|principal|professional|associate|member|employee|staff|other)$/.test(t)) return { level: "staff", doubt: "this one word is used for very different levels" };
  if (/\bchief of staff\b/.test(t)) return { level: "director", doubt: "chief of staff has no fixed level" };
  const chief = /\bchief\b.*\bofficer\b|\bchief (?:executive|financial|information|technology|technical|operating|marketing|revenue|security|data|product|people|human|legal|medical|nursing|digital|risk|commercial|compliance|analytics|innovation|strategy|customer|experience|sustainability|growth|investment)\b/.test(t);
  if (chief || CHIEF_PATTERNS.some((c) => c.pattern.test(t))) return { level: "c_level", doubt: null };
  if (/\bchief\b/.test(t)) return { level: "head", doubt: "\"chief\" is used here without \"officer\"" };
  if (/\bvp\b/.test(t)) return { level: "vp", doubt: null };
  if (/\bmanaging (?:director|partner|member)\b/.test(t)) return { level: /partner|member/.test(t) ? "owner" : "c_level", doubt: null };
  if (/\b(?:owner|founder|proprietor)\b/.test(t) && !/\b(?:product|process|data|service|system|content|application|platform|business) owner\b/.test(t)) return { level: "owner", doubt: null };
  if (/\bpresident\b/.test(t)) return { level: "c_level", doubt: null };
  if (/\bchair\b/.test(t)) return { level: "c_level", doubt: "a chair may not run the company day to day" };
  if (/\bboard (?:member|director)\b|\bnon executive\b/.test(t)) return { level: "c_level", doubt: "a board role is not an operating role" };
  if (/\bshareholder\b/.test(t)) return { level: "owner", doubt: "a shareholder may be a partner or only an investor" };
  if (/\bpartner\b/.test(t) && !/\b(?:business|hr|people|talent|channel|finance|technology|client|sales|marketing|it|success|alliance|support|account|product) partner\b|\bpartner (?:business|manager|marketing|account|success|sales|development|enablement|solutions?|engineer\w*|relations|program\w*|director)\b/.test(t)) return { level: "owner", doubt: null };
  if (/\bhead\b/.test(t) && !/\bhead (?:count|teacher|coach|chef|cashier|nurse|start)\b/.test(t)) return { level: /\b(?:assistant|deputy) head\b/.test(t) ? "manager" : "head", doubt: null };
  if (/\bdirector\b/.test(t)) {
    if (/\b(?:assistant|deputy|associate) director\b/.test(t)) return { level: "director", doubt: null };
    if (/\bassistant (?:to|for)\b/.test(t)) return { level: "entry", doubt: null };
    return { level: "director", doubt: null };
  }
  if (/\b(?:superintendent|dean|provost|controller|comptroller|treasurer|general counsel|city manager|county manager)\b/.test(t)) return { level: "director", doubt: "this role is usually director level, but it is not in the title" };
  if (/\bgeneral manager\b/.test(t)) return { level: "director", doubt: "a general manager can rank as manager or director" };
  if (/\bmanager\b|\bsupervisor\b|\bmanagement$/.test(t)) return { level: "manager", doubt: /\b(?:assistant|deputy|associate|junior) manager\b|\bsupervisor\b/.test(t) ? "this is below a full manager in many companies" : null };
  if (/\b(?:team|desk|account|strategy|tech|technical|technology|project|group|section|practice|squad|shift|development|engineering|product|design|marketing|sales|it|data|security|operations|qa|support|department) (?:lead|leader)\b|^lead\b|\b(?:lead|leader)$/.test(t)) return { level: "manager", doubt: "a lead may or may not manage people" };
  if (/\b(?:foreman|coordinator)\b/.test(t)) return { level: "staff", doubt: null };
  if (/\b(?:senior|principal|staff (?:\w+ )?(?:engineer|scientist|developer|architect)|expert|architect|distinguished|fellow)\b/.test(t)) return { level: "senior", doubt: null };
  if (/\b(?:assistant|associate|adjunct) professor\b/.test(t)) return { level: "staff", doubt: null };
  if (/\b(?:assistant|junior|clerk|receptionist|secretary|entry level|aide)\b/.test(t)) return { level: "entry", doubt: null };
  if (/\w/.test(t)) return { level: "staff", doubt: null };
  return { level: null, doubt: null };
}

export function readTitle(raw: string): TitleReading {
  const original = tidy(raw);
  const text = normaliseTitle(original);
  if (!text || !/[\p{L}]/u.test(text)) return { text, seniority: null, functions: [], doubt: original ? "the title has no words in it" : null };
  const { level, doubt } = readSeniority(text);
  const functions = new Set<JobFunction>();
  for (const c of CHIEF_PATTERNS) if (c.pattern.test(text)) c.functions.forEach((f) => functions.add(f));
  if (/\bchief executive\b/.test(text)) functions.add("general");
  if (/\bchief operating\b/.test(text)) functions.add("operations");
  for (const [fn, pattern] of FUNCTION_WORDS) {
    if (!pattern.test(text)) continue;
    // "it" is also a pronoun, so lower-case text only counts when the original wrote it in capitals.
    if (fn === "it" && !new RegExp(pattern.source.replace("it|", "")).test(text) && !LOOSE_IT.test(original) && !/^it\b[^a-z]*(?:$|[,/|&-]|(?=\s(?:and|&)))/i.test(original) && !/\bit (?:manager|director|head|admin\w*|support|security|operations|project|specialist|analyst|consultant|lead|engineer)/i.test(original) && !/\b(?:of|,|-|for) it$/i.test(original)) continue;
    functions.add(fn);
  }
  if (functions.has("security")) functions.add("it");
  if (level === "owner" && functions.size === 0) functions.add("general");
  if (/^(?:founder|owner|president|chair|partner|managing partner|managing director)\b/.test(text)) functions.add("general");
  // Narrow the noisy words when a stronger one is present.
  if (functions.has("healthcare") && functions.has("it") && !/\b(?:it|information|technology|systems|applications?|informatic\w*)\b/.test(text)) functions.delete("it");
  if (functions.has("engineering") && /\bsales engineer/.test(text)) functions.add("sales");
  if (functions.size > 1 && functions.has("operations") && /\b(?:project|program|programme|process|delivery)\b/.test(text) && !/\boperations?\b/.test(text)) functions.delete("operations");
  if (functions.size > 1 && functions.has("product") && /\bproduct (?:marketing|design|engineer\w*|sales|support)\b/.test(text)) functions.delete("product");
  return { text, seniority: level, functions: [...functions], doubt };
}

/** Whether a phrase from the spec appears in the title as whole words. "IT Manager" matches "Senior IT Manager". */
export function titleContains(titleText: string, phrase: string): boolean {
  const p = normaliseTitle(phrase);
  if (!p) return false;
  const haystack = ` ${titleText} `;
  if (haystack.includes(` ${p} `)) return true;
  // "Director of IT" and "IT Director" are the same words in another order.
  const words = p.split(" ").filter((w) => !["of", "the", "and", "for", "de", "der"].includes(w));
  return words.length > 1 && words.every((w) => haystack.includes(` ${w} `));
}
