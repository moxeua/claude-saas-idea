import { writeCsv } from "@/engine/files";
import { specSchema, type Lead, type Spec } from "@/engine/types";

/**
 * Invented people and companies, on addresses that cannot exist. Shown wherever
 * the product is demonstrated, always labelled as a sample.
 */
export const SAMPLE_HEADERS = ["First Name", "Last Name", "Job Title", "Company Name", "Business Email", "Country", "No. of Employees", "Direct Phone", "Lead Date"];
export const SAMPLE_ROWS: string[][] = [
  ["Maya", "Kellerton", "IT Director", "Alderbrook Foods", "maya.kellerton@alderbrook.example", "United States", "1,001-5,000", "+1 212 555 0114", "2026-11-18"],
  ["Tom", "Osterly", "VP Information Technology", "Brightwater Clinics", "t.osterly@brightwater.example", "USA", "501-1000", "+1 312 555 0147", "2026-11-18"],
  ["Lena", "Marchetti", "Marketing Coordinator", "Calloway Freight", "lena.marchetti@calloway.example", "United States", "201-500", "+1 415 555 0190", "2026-11-19"],
  ["Jon", "Abernash", "Head of Infrastructure", "Dunmore Paper", "jon.abernash@dunmore.example", "United Kingdom", "1001-5000", "+44 20 7946 0112", "2026-11-19"],
  ["Priya", "Venkatar", "IT Manager", "Alderbrook Foods", "priya.venkatar@alderbrook.example", "United States", "1,001-5,000", "+1 212 555 0115", "2026-11-19"],
  ["Sam", "Okonjo", "Chief Information Officer", "Eastvale Insurance", "sam.okonjo@eastvale.example", "United States", "5001-10,000", "+1 617 555 0161", "2026-11-20"],
  ["Carlos", "Ibarrena", "Security Manager", "Fennimore Steel", "c_i@gmail.com", "United States", "501-1000", "+1 313 555 0108", "2026-11-20"],
  ["Aisha", "Raymore", "IT Director", "Glenrose Housing", "aisha.raymore@glenrose.example", "Germany", "501-1000", "+49 30 23125 014", "2026-11-20"],
  ["Felix", "Brandtner", "Network Lead", "Hollis Marine", "felix.brandtner@hollismarine.example", "United States", "201-500", "+1 206 555 0133", "2026-11-21"],
  ["Nora", "Lindgarde", "Director of Security Operations", "Alderbrook Foods", "nora.lindgarde@alderbrook.example", "United States", "1,001-5,000", "+1 212 555 0116", "2026-11-21"],
  ["Tom", "Osterly", "VP Information Technology", "Brightwater Clinics", "T.Osterly@brightwater.example", "USA", "501-1000", "+1 312 555 0147", "2026-11-22"],
  ["Ines", "Carvalhosa", "IT Manager", "Juniper Vale Schools", "info@junipervale.example", "United States", "1001-5000", "+1 503 555 0172", "2026-11-22"],
  ["Omar", "Haddadin", "Director, IT Infrastructure", "Kestrel Logistics", "omar.haddadin@kestrel.example", "United States", "1001-5000", "+1 214 555 0185", "2026-11-22"],
  ["Grace", "Whitlam", "Student", "Larkhill College", "grace.whitlam@larkhill.example", "United States", "1001-5000", "+1 919 555 0126", "2026-11-23"],
  ["Viktor", "Halloran", "Information Security Manager", "Mossgate Energy", "viktor.halloran@mossgate.example", "UK", "501-1000", "+44 20 7946 0158", "2026-11-23"],
  ["Helen", "Strandberg", "IT Director", "Northcote Textiles", "helen.strandberg@northcote.example", "United States", "11-50", "+1 704 555 0139", "2026-11-23"],
  ["Ravi", "Deshmukhe", "Head of IT", "Orchard Lane Retail", "ravi.deshmukhe@orchardlane.example", "United States", "1001-5000", "+1 614 555 0104", "2026-11-24"],
  ["Paula", "Quintero", "Cloud Operations Manager", "Pennard Optics", "paula.quintero@pennard,example", "United States", "501-1000", "+1 585 555 0168", "2026-11-24"],
  ["Ben", "Ashworthy", "Vice President, IT", "Quarrystone Homes", "ben.ashworthy@quarrystone.example", "United States", "501-1000", "", "2026-11-24"],
  ["Dana", "Mirzoyan", "IT Security Director", "Redfern Pharma", "dana.mirzoyan@redfern.example", "United States", "5001-10,000", "+1 609 555 0193", "2026-11-25"],
];
export const SAMPLE_SPEC: Spec = specSchema.parse({ countries: ["US", "GB"], seniorities: ["manager", "director", "head", "vp", "c_level"], functions: ["it", "security"], employeesMin: 200, perCompany: 2 });

/** What a client might send back for the sample. Two reasons cannot be seen in any file. */
export const SAMPLE_REPORT_HEADERS = ["Email", "Status", "Rejection Reason"];
export const SAMPLE_REPORT_ROWS: string[][] = [
  ["lena.marchetti@calloway.example", "Rejected", "Job title outside target"],
  ["c_i@gmail.com", "Rejected", "Non-business email"],
  ["aisha.raymore@glenrose.example", "Rejected", "Geo - not in target country"],
  ["nora.lindgarde@alderbrook.example", "Rejected", "Over per-account cap"],
  ["helen.strandberg@northcote.example", "Rejected", "Company size"],
  ["omar.haddadin@kestrel.example", "Rejected", "Hard bounce"],
  ["viktor.halloran@mossgate.example", "Rejected", "Already in our database"],
];
export const csvBytes = (headers: string[], rows: string[][]) => new TextEncoder().encode(writeCsv(headers, rows));

/** The first sample rows as leads, for the demonstration on the home page. */
export const SAMPLE_LEADS: Lead[] = SAMPLE_ROWS.slice(0, 11).map(([first_name, last_name, job_title, company, email, country, employees], i) => ({
  row: i + 2,
  fields: { first_name: first_name!, last_name: last_name!, job_title: job_title!, company: company!, email: email!, country: country!, employees: employees! },
  answers: {},
  extra: {},
}));
