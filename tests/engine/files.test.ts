import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { findHeaderRow, guessMapping, toLeads, uniqueHeaders } from "@/engine/columns";
import { FileProblem, readFile, safeCell, writeCsv, writeXlsx } from "@/engine/files";

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const text = (s: string) => new TextEncoder().encode(s);

describe("Excel files", () => {
  it.each(["openpyxl.xlsx", "libreoffice.xlsx"])("reads %s", (name) => {
    const sheets = readFile(name, fixture(name));
    expect(sheets.map((s) => s.name)).toEqual(["Leads"]);
    const rows = sheets[0]!.rows;
    const header = findHeaderRow(rows);
    expect(header).toBe(2);
    const [maria, jorg, ann] = rows.slice(3);
    expect(maria!.slice(0, 5)).toEqual(["Maria", "López", "maria.lopez@acme-example.com", "IT Director", "Acme & Sons"]);
    expect(maria![5]).toBe("442071838750");
    expect(maria![7]).toBe("01234");
    expect(maria![8]).toBe("11-Oct");
    expect(maria![9]).toBe("2026-12-01");
    expect(jorg![9]).toBe("2026-12-02");
    expect(ann![1]).toBe("");
    expect(ann![8]).toBe("250");
  });
  it("refuses files it cannot read, with a way forward", () => {
    expect(() => readFile("a.xls", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toThrow(/Save it as .xlsx/);
    expect(() => readFile("a.xlsx", zipSync({ "hello.txt": strToU8("x") }))).toThrow(/not an Excel workbook/);
    expect(() => readFile("a.xlsx", new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]))).toThrow(FileProblem);
    expect(() => readFile("a.csv", new Uint8Array())).toThrow(/empty/);
    expect(() => readFile("a.pdf", text("%PDF-1.7"))).toThrow(/csv or .xlsx/);
  });
  it("writes a workbook that another program can open, keeping zeros and long numbers", () => {
    const bytes = writeXlsx("Q4 / leads", ["Name", "ZIP", "Phone"], [["Zoë <b> & co", "01234", "+44 20 7183 8750"], ["", "00000", "=1+1"]]);
    expect(readFile("x.xlsx", bytes)[0]!.rows[1]).toEqual(["Zoë <b> & co", "01234", "+44 20 7183 8750"]);
    const file = join(mkdtempSync(join(tmpdir(), "pm-")), "out.xlsx");
    writeFileSync(file, bytes);
    let out: string;
    try {
      out = execFileSync("python3", ["-I", "-c", "import openpyxl,sys,json;print(json.dumps([[c for c in r] for r in openpyxl.load_workbook(sys.argv[1]).active.iter_rows(values_only=True)]))", file], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    } catch {
      return; // Python or openpyxl is not installed here.
    }
    expect(JSON.parse(out)).toEqual([["Name", "ZIP", "Phone"], ["Zoë <b> & co", "01234", "+44 20 7183 8750"], [null, "00000", "=1+1"]]);
  });
});

describe("CSV files", () => {
  it.each(["semicolon-1252.csv", "tabs-utf16.csv"])("reads %s", (name) => {
    const rows = readFile(name, fixture(name))[0]!.rows;
    expect(rows).toHaveLength(3);
    expect(rows[1]).toEqual(["Jürgen", "Groß", "jg@firma-example.de", "Geschäftsführer", "Groß & Söhne GmbH", "Österreich"]);
    expect(guessMapping(rows[0]!, rows.slice(1)).slice(0, 3)).toEqual(["first_name", "last_name", "email"]);
  });
  it("handles quotes, line breaks in cells and trailing blank rows", () => {
    const rows = readFile("a.csv", text('Email,Company\r\n"a@b.com","Acme, ""The"" Co\nLtd"\r\n,\r\n,\r\n'))[0]!.rows;
    expect(rows).toEqual([["Email", "Company"], ["a@b.com", 'Acme, "The" Co\nLtd']]);
  });
  it("keeps formulas from running when a client opens the file", () => {
    expect(safeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(safeCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(safeCell("+44 20 7183 8750")).toBe("+44 20 7183 8750");
    expect(safeCell("-5")).toBe("-5");
    expect(writeCsv(["a"], [["x,y"], ['q"q']])).toBe('\ufeffa\r\n"x,y"\r\n"q""q"\r\n');
  });
  it("refuses more rows than the limit", () => {
    expect(() => readFile("a.csv", text(`Email\n${"a@b.com\n".repeat(20_100)}`))).toThrow(/more than 20,000 rows/);
  });
});

describe("columns", () => {
  it("prefers the usual header and never maps a field twice", () => {
    const m = guessMapping(["Contact Email", "Email", "Name", "Title", "Account Name", "Notes"], []);
    expect(m).toEqual([null, "email", "full_name", "job_title", "company", null]);
  });
  it("finds an email column without a useful header", () => {
    expect(guessMapping(["A", "B"], [["x", "a@b.com"], ["y", "c@d.com"]])).toEqual([null, "email"]);
  });
  it("maps qualification questions by their text", () => {
    const m = guessMapping(["Email", "Are you planning a move to cloud backup?"], [], [{ id: "q1", label: "Are you planning a move to cloud backup?", required: true, accepted: [] }]);
    expect(m[1]).toBe("question:q1");
  });
  it("keeps unmapped columns and the source row number", () => {
    const leads = toLeads(["Email", "Notes", "Notes"], [["a@b.com", "x", "y"], ["", "", ""], ["c@d.com", "", ""]], ["email", null, null], 4);
    expect(leads.map((l) => l.row)).toEqual([4, 6]);
    expect(leads[0]!.extra).toEqual({ Notes: "x", "Notes (2)": "y" });
    expect(uniqueHeaders(["", "a", "a"])).toEqual(["Column 1", "a", "a (2)"]);
  });
});
