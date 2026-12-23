import { describe, expect, it } from "vitest";
import { companyKey, nearCompany } from "@/engine/company";
import { cleanDomain, cleanEmail, isFreeMailbox, isSharedInbox, parseEmail, registrable, suggestEmail } from "@/engine/email";
import { parseCountry, parseState } from "@/engine/places";
import { detectDateOrder, isoDate, parseDate, parseEmployees, readIndustry, splitName, testEntry, tidyName } from "@/engine/values";

describe("email", () => {
  it.each(["a@b.co", "first.last+tag@sub.example.co.uk", "o'neil@example.ie", "jürgen@firma.de"])("accepts %s", (e) => expect(parseEmail(e)).not.toBeNull());
  it.each(["", "a", "a@", "@b.com", "a@b", "a..b@c.com", ".a@c.com", "a@b..com", "a@-b.com", "a@b.123", "a b@c.com", `${"x".repeat(65)}@c.com`])("refuses %s", (e) => expect(parseEmail(e)).toBeNull());
  it("removes wrappers from copy and paste", () => {
    expect(cleanEmail(" mailto:Jo@Acme.com; ")).toBe("jo@acme.com");
    expect(cleanEmail('"Jo Smith" <jo@acme.com>')).toBe("jo@acme.com");
    expect(cleanEmail("jo@acme.com\u200b")).toBe("jo@acme.com");
  });
  it("suggests, but does not change, likely typing mistakes", () => {
    expect(suggestEmail("jo", "gmial.com")).toBe("jo@gmail.com");
    expect(suggestEmail("jo", "acme.con")).toBe("jo@acme.com");
    expect(suggestEmail("jo", "acme.com")).toBeNull();
    expect(suggestEmail("jo", "mail.com")).toBeNull();
    expect(suggestEmail("jo", "gmx.com")).toBeNull();
  });
  it("knows personal and shared mailboxes", () => {
    expect(["gmail.com", "yahoo.co.uk", "hotmail.fr", "outlook.com", "web.de"].every(isFreeMailbox)).toBe(true);
    expect(["acme.com", "liveperson.com", "outlooktravel.com"].some(isFreeMailbox)).toBe(false);
    expect(isSharedInbox("info") && isSharedInbox("no-reply") && !isSharedInbox("sam")).toBe(true);
  });
  it("finds the registered domain", () => {
    expect(registrable("mail.eu.acme.com")).toBe("acme.com");
    expect(registrable("mail.acme.co.uk")).toBe("acme.co.uk");
    expect(cleanDomain("https://www.Acme.com/about?x=1")).toBe("acme.com");
    expect(cleanDomain("not a domain")).toBeNull();
  });
});

describe("company names", () => {
  it.each([
    ["The Acme Co., Ltd.", "ACME"],
    ["Groß & Söhne GmbH", "Gross and Sohne"],
    ["I.B.M. Corporation", "IBM"],
    ["Société Générale S.A.", "Societe Generale"],
    ["Foo Inc. (formerly Bar)", "Foo"],
  ])("%s equals %s", (a, b) => expect(companyKey(a)).toBe(companyKey(b)));
  it("keeps a name that is only a legal word", () => expect(companyKey("The Company")).not.toBe(""));
  it("asks about close names but not about unrelated ones", () => {
    expect(nearCompany(companyKey("Deutsche Bank Securities"), companyKey("Deutsche Bank AG"))).toBe(true);
    expect(nearCompany(companyKey("Microsft"), companyKey("Microsoft"))).toBe(true);
    expect(nearCompany(companyKey("Delta Air Lines"), companyKey("Delta Dental"))).toBe(false);
    expect(nearCompany(companyKey("ABB"), companyKey("ABC"))).toBe(false);
  });
});

describe("places", () => {
  it.each([["UK", "GB"], ["U.S.A.", "US"], ["Deutschland", "DE"], ["Österreich", "AT"], ["The Netherlands", "NL"], ["USA ", "US"], ["Korea, Republic of", "KR"], ["ISR", "IL"], ["Allemagne", "DE"], ["Atlantis", null]])("%s is %s", (a, b) => expect(parseCountry(a)).toBe(b));
  it("reads states, and does not guess between countries", () => {
    expect(parseState("Calif.", "US")).toBe("US-CA");
    expect(parseState("on", "CA")).toBe("CA-ON");
    expect(parseState("WA", null)).toBeNull();
    expect(parseState("Texas", null)).toBe("US-TX");
  });
});

describe("company size", () => {
  it.each([
    ["51-200", 51, 200],
    ["1,001 to 5,000 employees", 1001, 5000],
    ["1k-5k", 1000, 5000],
    ["10,000+", 10000, Infinity],
    ["<50", 1, 50],
    ["250", 250, 250],
    ["1.000-4.999", 1000, 4999],
    ["More than 500", 500, Infinity],
  ])("%s", (text, min, max) => expect(parseEmployees(text)).toMatchObject({ min, max }));
  it("repairs ranges that Excel turned into dates", () => {
    expect(parseEmployees("Nov-50")).toMatchObject({ min: 11, max: 50, repaired: "11-50" });
    expect(parseEmployees("10-Feb")).toMatchObject({ min: 2, max: 10 });
    expect(parseEmployees("11-Oct")).toMatchObject({ min: 10, max: 11 });
  });
  it("does not guess", () => expect(["", "large", "5-", "0"].map(parseEmployees)).toEqual([null, null, null, null]));
});

describe("dates", () => {
  const iso = (v: string, o?: "mdy" | "dmy") => {
    const d = parseDate(v, o);
    return d && isoDate(d.date);
  };
  it("reads common formats", () => {
    expect(iso("2026-12-01T10:00:00Z")).toBe("2026-12-01");
    expect(iso("12/25/2026")).toBe("2026-12-25");
    expect(iso("25/12/2026")).toBe("2026-12-25");
    expect(iso("1 Dec 2026")).toBe("2026-12-01");
    expect(iso("December 1st, 2026")).toBe("2026-12-01");
    expect(iso("46357")).toBe("2026-12-01");
    expect(iso("04/05/2026", "dmy")).toBe("2026-05-04");
    expect(iso("31/02/2026")).toBeNull();
    expect(iso("soon")).toBeNull();
  });
  it("marks dates that could be read two ways", () => expect(parseDate("04/05/2026")?.ambiguous).toBe(true));
  it("learns the order from the column", () => {
    expect(detectDateOrder(["04/05/2026", "25/04/2026"])).toBe("dmy");
    expect(detectDateOrder(["04/05/2026", "04/25/2026"])).toBe("mdy");
    expect(detectDateOrder(["04/05/2026"])).toBeNull();
  });
});

describe("names and industries", () => {
  it("only changes names typed in one case", () => {
    expect(tidyName("MARIA")).toBe("Maria");
    expect(tidyName("anne-marie")).toBe("Anne-Marie");
    expect(tidyName("McDonald")).toBe("McDonald");
    expect(tidyName("o'neil")).toBe("O'Neil");
    expect(tidyName("JD")).toBe("JD");
  });
  it("splits full names", () => {
    expect(splitName("Dr. Ludwig van Beethoven")).toEqual({ first: "Ludwig", last: "van Beethoven" });
    expect(splitName("Smith, Jo")).toEqual({ first: "Jo", last: "Smith" });
  });
  it("finds test entries", () => {
    expect(testEntry("Test", "Test", "a@b.com")).toBe("certain");
    expect(testEntry("Jo", "Smith", "test@acme.com")).toBe("certain");
    expect(testEntry("Jo", "Sm1th", "jo@acme.com")).toBe("maybe");
    expect(testEntry("Testa", "Rossa", "t@acme.com")).toBeNull();
  });
  it("groups industries", () => {
    expect(readIndustry("Hospital & Health Care")).toContain("healthcare");
    expect(readIndustry("Banking")).toContain("financial_services");
    expect(readIndustry("Zorbing")).toEqual([]);
  });
});
