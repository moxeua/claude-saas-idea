import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { businessName, readBallot, soundsLikeCategory } from "@/import/ballot";
import { decodeText, FileProblem, MAX_COLUMNS, readCsv, readFile } from "@/import/files";
import { linesFromText, type Line } from "@/import/lines";
import { readPasted } from "@/import/pasted";
import { checkOldBallot, guessLayout, readTime } from "@/import/old-ballot";

const bytes = (t: string) => new TextEncoder().encode(t);
const xlsx = (sheet: string, extra: Record<string, string> = {}) => zipSync({
  "xl/workbook.xml": strToU8(`<workbook xmlns:r="r"><sheets><sheet name="Votes &amp; more" sheetId="1" r:id="rId1"/></sheets></workbook>`),
  "xl/_rels/workbook.xml.rels": strToU8(`<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`),
  "xl/sharedStrings.xml": strToU8(`<sst><si><t>Best Pizza</t></si><si><r><t>Joe’s </t></r><r><t>Pizza &amp; Sons</t></r></si></sst>`),
  "xl/styles.xml": strToU8(`<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="22"/></cellXfs></styleSheet>`),
  "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData>${sheet}</sheetData></worksheet>`),
  ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, strToU8(v)])),
});

describe("tables", () => {
  it("reads commas, semicolons, tabs, quotes and Excel's own hint", () => {
    expect(readCsv(bytes('Name,Choice\nA,"Joe, the baker"\n'))[1]).toEqual(["A", "Joe, the baker"]);
    expect(readCsv(bytes("Name;Choice\nA;B, C\nD;E\n"))[1]).toEqual(["A", "B, C"]);
    expect(readCsv(bytes("Name\tChoice\nA\tB\nC\tD\n"))[2]).toEqual(["C", "D"]);
    expect(readCsv(bytes("sep=|\nName|Choice\nA|B\n"))[1]).toEqual(["A", "B"]);
    expect(readCsv(bytes('a,b\n"two\nlines",c\n'))[1]).toEqual(["two\nlines", "c"]);
  });
  it("reads the alphabets old programs write", () => {
    expect(decodeText(new Uint8Array([0x43, 0x61, 0x66, 0xe9]))).toBe("Café");
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x43, 0, 0xe9, 0]))).toContain("Cé");
    expect(decodeText(bytes("\ufeffCafé")).endsWith("Café")).toBe(true);
  });
  it("reads an Excel workbook with dates", () => {
    const [sheet] = readFile("votes.xlsx", xlsx(`<row r="1"><c r="A1" t="inlineStr"><is><t>When</t></is></c><c r="B1" t="s"><v>0</v></c></row><row r="2"><c r="A2" s="1"><v>46508.5</v></c><c r="B2" t="s"><v>1</v></c></row>`));
    expect(sheet!.name).toBe("Votes & more");
    expect(sheet!.rows[0]).toEqual(["When", "Best Pizza"]);
    expect(sheet!.rows[1]![1]).toBe("Joe’s Pizza & Sons");
    expect(readTime(sheet!.rows[1]![0]!)).toBe(Date.UTC(2027, 4, 1, 12));
  });
  it("says in words why a file cannot be read", () => {
    const why = (name: string, b: Uint8Array) => { try { readFile(name, b); return "read"; } catch (e) { expect(e).toBeInstanceOf(FileProblem); return (e as Error).message; } };
    expect(why("a.csv", bytes(""))).toMatch(/empty/);
    expect(why("a.csv", bytes("\n\n"))).toMatch(/no rows/);
    expect(why("a.xls", new Uint8Array([0xd0, 0xcf, 1]))).toMatch(/old \.xls/);
    expect(why("a.pdf", bytes("%PDF-1.7"))).toMatch(/\.csv or \.xlsx/);
    expect(why("a.xlsx", new Uint8Array([0x50, 0x4b, 3, 4, 9, 9]))).toMatch(/could not be opened|not an Excel/);
    expect(why("a.xlsx", zipSync({ "hello.txt": strToU8("x") }))).toMatch(/not an Excel/);
    expect(why("a.csv", bytes(Array.from({ length: MAX_COLUMNS + 1 }, () => "x").join(",")))).toMatch(/columns/);
  });
});

describe("last year's winners as text", () => {
  const read = (text: string) => readBallot(linesFromText(text)).categories.map((c) => [c.name, c.nominees] as const);
  it("AC27 reads 'Best …' with names under it", () => {
    expect(read("Best Pizza\nWinner: Joe’s Pizza\nFinalist: Slate Street Pizza\n\nBest Bakery\nWinner: Rise & Shine\nFinalist: Corner Loaf\n\nBest Florist\nWinner: Bloom\nFinalist: Petal Pushers")).toEqual([["Pizza", ["Joe’s Pizza", "Slate Street Pizza"]], ["Bakery", ["Rise & Shine", "Corner Loaf"]], ["Florist", ["Bloom", "Petal Pushers"]]]);
  });
  it("AC27 reads one line per category", () => {
    const names = ["Bakery", "Barbershop", "Coffee Shop", "Dentist", "Florist", "Gym", "Hair Salon", "Plumber", "Veterinarian", "Pizza"];
    expect(read(names.map((n, i) => `${n}: Shop Number ${"ABCDEFGHIJ"[i]}`).join("\n"))).toEqual(names.map((n, i) => [n, [`Shop Number ${"ABCDEFGHIJ"[i]}`]]));
  });
  it("keeps the name and leaves the address, the phone and the web page", () => {
    expect(businessName("1. Joe’s Diner, 12 Main St., 555-0134")).toBe("Joe’s Diner");
    expect(businessName("Winner: Second Slice")).toBe("Second Slice");
    expect(businessName("Runner-up – 40 Volume Salon")).toBe("40 Volume Salon");
    expect(soundsLikeCategory("Best Pizza")).toBeGreaterThan(0.9);
    expect(soundsLikeCategory("Joe’s Diner")).toBeLessThan(0.3);
  });
  it("does not take the headline of the page for a group", () => {
    const line = (text: string, style: string): Line => ({ text, style });
    const page = [line("The Best of Quillhaven 2025", "h1"), ...["Bakery", "Florist", "Dentist", "Pizza"].flatMap((c) => [line(c, "h3"), line(`The ${c} One`, "li")])];
    expect(readBallot(page).categories.map((c) => c.group)).toEqual(["", "", "", ""]);
    expect(readBallot([line("Food", "h1"), ...page.slice(1)]).categories[0]!.group).toBe("Food");
  });
  it("AC27 takes a category without a name for what it is, and not for a heading over the next ones", () => {
    const line = (text: string, style: string) => ({ text, style });
    const one = (category: string, name?: string) => [line(`Best ${category}`, "h3"), ...(name ? [line(name, "p*")] : [])];
    const page = [line("Food", "h2"), ...one("Bakery", "Flour Power"), ...one("Brewery"), ...one("Burger", "Patty's"), ...one("Cafe", "Cafe Uno"), line("Services", "h2"), ...one("Plumber", "Pipe Pros"), ...one("Roofer", "Top Roofs")];
    const { categories, unread } = readPasted({ page, text: "" });
    expect(categories.map((c) => [c.group, c.name, ...c.nominees])).toEqual([["Food", "Bakery", "Flour Power"], ["Food", "Burger", "Patty's"], ["Food", "Cafe", "Cafe Uno"], ["Services", "Plumber", "Pipe Pros"], ["Services", "Roofer", "Top Roofs"]]);
    expect(unread.map((u) => u.text)).toContain("Brewery");
  });

  it("AC27 sees when the name stands above its category, and never turns a list that has some names missing", () => {
    const text = "Tantalus Bikes\nBest Bike Shop\nTD Canada Trust\nBest Bank\nThe Broken Seal\nBest Cocktail\nBest Mocktail\nThe Ninja Gym\nBest Play Spot\nPepe's\nBest Steak\nBest Burger\nThe Watershed\nBest Patio\nBest Brunch";
    const names = (t: string) => Object.fromEntries(readPasted({ page: [], text: t }).categories.map((c) => [c.name, c.nominees.join(", ")]));
    expect(names(text)).toEqual({ "Bike Shop": "Tantalus Bikes", Bank: "TD Canada Trust", Cocktail: "The Broken Seal", Mocktail: "The Broken Seal", "Play Spot": "The Ninja Gym", Steak: "Pepe's", Burger: "Pepe's", Patio: "The Watershed", Brunch: "The Watershed" });
    const missing = "Food\nBest Bakery\nBest Brewery\nPatty's\nBest Cafe\nBest Deli\nCafe Uno\nBest Gym\nBest Hotel\nThe Inn\nBest Florist\nBlossoms\nBest Plumber\nPipe Pros";
    expect(names(missing)).toMatchObject({ Brewery: "Patty's", Deli: "Cafe Uno", Hotel: "The Inn", Florist: "Blossoms", Plumber: "Pipe Pros" });
  });

  it("AC27 leaves out addresses beside a name, and does not take an index of departments for winners", () => {
    const line = (style: string, text: string) => ({ style, text });
    const shop = (c: string, n: string) => [line("h3", `Best ${c}`), line("p*", "Winner:"), line("p", n), line("p", "Location: 12 Main St, La Mesa"), line("p", "Website: example.com"), line("p", "(See listing under Best Burrito)")];
    expect(readPasted({ page: [...shop("Bakery", "Flour Power"), ...shop("Florist", "Blossoms"), ...shop("Gym", "Iron Works")], text: "" }).categories.map((c) => c.nominees)).toEqual([["Flour Power"], ["Blossoms"], ["Iron Works"]]);
    const index = ["Food and Restaurants", "Retail", "Home Services", "Beauty & Wellness", "Auto Services", "Professional Services", "Drinks", "Weddings"].map((t) => line("h3", t));
    expect(readPasted({ page: index, text: "" }).categories).toEqual([]);
    const spots = Array.from({ length: 24 }, (_, i) => [line("p*", `${["Asiatown", "Downtown", "Tremont"][i % 3]} Hangout ${"ABCDEFGH"[i % 8]}:`), line("p", `${"ABCDEFGHIJKLMNOPQRSTUVWX"[i]}lder & Sons`)]).flat();
    expect(readPasted({ page: spots, text: "" }).categories).toHaveLength(24);
  });

  it("AC27 reads names that say themselves who won, and leaves that out of the name", () => {
    const line = (style: string, text: string) => ({ style, text });
    const shops = ["Artist", "Kids Activity", "Thai / Teriyaki", "Bakery", "Dinner", "Winery"];
    const page = [line("p*^", "WINNERS: FOOD AND DRINK"), ...shops.slice(0, 4).flatMap((c, i) => [line("p", c), line("p", `Alder ${i} (Winner)`), line("p", `Birch ${i} (Finalist)`)]), line("p*^", "WINNERS: HEALTH AND FITNESS"), ...shops.slice(4).flatMap((c, i) => [line("p", c), line("p", `Cedar ${i} (Winner)`), line("p", `Doug ${i} (Finalist)`)])];
    expect(readPasted({ page, text: "" }).categories.map((c) => [c.group, c.name, ...c.nominees])).toEqual([
      ...shops.slice(0, 4).map((c, i) => ["Food and Drink", c, `Alder ${i}`, `Birch ${i}`]), ...shops.slice(4).map((c, i) => ["Health and Fitness", c, `Cedar ${i}`, `Doug ${i}`])].map(([g, ...c]) => [g!.replace(" and ", " And "), ...c]));
    const choice = ["Burgers", "Steaks", "Tacos", "Dry Cleaner", "Florist"].flatMap((c, i) => [line("p*", c), line("p", `Alder ${"ABCDE"[i]} – Readers’ Choice (TIE)`), line("p", `Birch ${"ABCDE"[i]} – 76107 Fave`)]);
    expect(readPasted({ page: choice, text: "" }).categories.map((c) => c.nominees)).toEqual([..."ABCDE"].map((x) => [`Alder ${x}`, `Birch ${x}`]));
    expect(businessName("The People's Choice")).toBe("The People's Choice");
  });

  it("AC27 takes a bar in a business name for part of the name, unless the whole list is written with bars", () => {
    const names = (text: string) => readPasted({ page: [], text }).categories.map((c) => c.nominees);
    const shops = ["Plumber", "Electrician", "Florist", "Bakery", "Dentist", "Gym"];
    expect(names(shops.map((c, i) => `Best ${c}\n${i ? `Alder ${"ABCDEF"[i]}` : "Radiant Plumbing / Air Conditioning"}\nBirch ${"ABCDEF"[i]}`).join("\n\n"))[0]).toEqual(["Radiant Plumbing / Air Conditioning", "Birch A"]);
    expect(names(shops.map((c, i) => `Best ${c}\nAlder ${"ABCDEF"[i]} / Birch ${"ABCDEF"[i]}`).join("\n\n"))[0]).toEqual(["Alder A", "Birch A"]);
    const line = (style: string, text: string) => ({ style, text });
    const page = [line("h2", "Food"), ...shops.flatMap((c, i) => [...(i === 3 ? [line("h2", "Daily email newsletter")] : []), line("h3", `Best ${c}`), line("p", `Alder ${"ABCDEF"[i]}`)])];
    expect(new Set(readPasted({ page, text: "" }).categories.map((c) => c.group))).toEqual(new Set(["Food"]));
  });

  it("AC27 reads a whole category on one line, and is not thrown off by a name of two letters", () => {
    const line = (style: string, text: string) => ({ style, text });
    const page = [line("h1", "Orlando’s best restaurants"), line("p", "Best Birria Winner: Las Carretas Finalists: Black Bean Deli, Taqueria Ameca Credit: Photo via Las Carretas/Facebook"), line("p", "Best Ramen Winner: Domu Finalists: Jinya Ramen Bar, Ramen Takagi"), line("p", "Best Lunch Winner: Beefy King Finalists: The Glass Knife, À La Cart Photo by Rob Bartlett"), line("p", "Sign up for our newsletter")];
    expect(readPasted({ page, text: "" }).categories.map((c) => [c.name, ...c.nominees])).toEqual([["Birria", "Las Carretas", "Black Bean Deli", "Taqueria Ameca"], ["Ramen", "Domu", "Jinya Ramen Bar", "Ramen Takagi"], ["Lunch", "Beefy King", "The Glass Knife", "À La Cart"]]);
    expect(soundsLikeCategory("DJ E-V")).toBeLessThanOrEqual(1);
    const picks = ["Burgers", "Tacos", "Pizza", "Sushi", "DJ", "Chef"].flatMap((c, i) => [line("p*", `${c}:`), line("p", ["Boss Chick N Beer", "Cilantro Taqueria", "Angelo’s", "Ginko", "DJ E-V", "Doug Katz"][i]!)]);
    expect(readPasted({ page: picks, text: "" }).categories.map((c) => c.name)).toEqual(["Burgers", "Tacos", "Pizza", "Sushi", "DJ", "Chef"]);
  });

  it("AC27 reads rows from a spreadsheet, whichever way round they are, and bare category names", () => {
    const pasted = (text: string, example = "") => readPasted({ page: [], text }, example).categories.map((c) => [c.group, c.name, ...c.nominees]);
    expect(pasted("Bakery\tMill\tFox\nFlorist\tBloom\tPetal\nDentist\tDr. Hall\t")).toEqual([["", "Bakery", "Mill", "Fox"], ["", "Florist", "Bloom", "Petal"], ["", "Dentist", "Dr. Hall"]]);
    expect(pasted("Category\tWinner\tRunner-up\tVotes\nBest Bakery\tMill\tFox\t120\nBest Florist\tBloom\tPetal\t88")).toEqual([["", "Bakery", "Mill", "Fox"], ["", "Florist", "Bloom", "Petal"]]);
    expect(pasted("Section\tCategory\tBusiness\nFood\tBakery\tMill\nFood\tBakery\tFox\nServices\tDentist\tDr. Hall")).toEqual([["Food", "Bakery", "Mill", "Fox"], ["Services", "Dentist", "Dr. Hall"]]);
    expect(pasted("Bakery\tFlorist\tDentist\nMill\tBloom\tDr. Hall\nFox\tPetal\tDr. Moss")).toEqual([["", "Bakery", "Mill", "Fox"], ["", "Florist", "Bloom", "Petal"], ["", "Dentist", "Dr. Hall", "Dr. Moss"]]);
    expect(pasted("Zorb\tMill\nQuux\tBloom\nWumpus\tPetal")).toEqual([]);
    expect(pasted("Zorb\tMill\nQuux\tBloom\nWumpus\tPetal", "Quux")).toHaveLength(3);
    expect(pasted("Bakery\nFlorist\nDentist\nCoffee Shop")).toEqual([["", "Bakery"], ["", "Florist"], ["", "Dentist"], ["", "Coffee Shop"]]);
    expect(pasted("FOOD\nBakery\nCoffee Shop\nPizza\nSERVICES\nDentist\nFlorist\nPlumber").map((c) => c[0])).toEqual(["Food", "Food", "Food", "Services", "Services", "Services"]);
    expect(pasted(Array.from({ length: 200 }, (_, i) => `Category ${i + 1}`).join("\n"))).toHaveLength(200);
    expect(pasted("Best Bakery\nWinner: Shop A\n\nBest Florist\nWinner: Shop B")).toEqual([["", "Bakery", "Shop A"], ["", "Florist", "Shop B"]]);
    expect(pasted("Call Ann on Monday\nBuy milk\nPay the printer")).toEqual([]);
  });

  describe("two short categories, however they were written", () => {
    const pasted = (text: string, example = "") => readPasted({ page: [], text }, example).categories.map((c) => [c.group, c.name, ...c.nominees]);
    const two = [["", "Pizza", "Joe’s Pizza", "Tony’s"], ["", "Bakery", "Flour Power", "Crumbs"]];
    const block = (dot: (i: number) => string, best = "Best ", gap = "\n") => `${best}Pizza\n${dot(0)}Joe’s Pizza\n${dot(1)}Tony’s${gap}${best}Bakery\n${dot(0)}Flour Power\n${dot(1)}Crumbs`;
    it.each([
      ["with an empty line between them", block(() => "", "Best ", "\n\n")],
      ["without the word best", block(() => "", "", "\n\n")],
      ["with nothing between them", block(() => "")],
      ["with dots", block(() => "• ")],
      ["with dashes", block(() => "- ", "")],
      ["with numbers", block((i) => `${i + 1}. `)],
      ["with the dots of Word", block(() => "·\t")],
      ["with the numbers of Word", block((i) => `${i + 1}.\t`)],
      ["with commas", "Best Pizza,Joe’s Pizza,Tony’s\nBest Bakery,Flour Power,Crumbs"],
      ["with bars", "Best Pizza | Joe’s Pizza | Tony’s\nBest Bakery | Flour Power | Crumbs"],
      ["in columns made of spaces", "Best Pizza     Joe’s Pizza     Tony’s\nBest Bakery    Flour Power     Crumbs"],
      ["with a colon", "Best Pizza: Joe’s Pizza; Tony’s\nBest Bakery: Flour Power; Crumbs"],
      ["in a letter", `Hello Dana,\n\nhere is the list you asked for.\n\n${block(() => "", "Best ", "\n\n")}`],
    ])("%s", (_, text) => {
      expect(pasted(text)).toEqual(two);
      expect(pasted(text, /Best Pizza/.test(text) ? "Best Pizza" : "Pizza")).toEqual(two);
    });
    it("one category alone, and names with a comma of their own", () => {
      expect(pasted("Best Pizza\nJoe’s Pizza\nTony’s")).toEqual([two[0]]);
      expect(pasted("Pizza\nJoe’s Pizza\nTony’s", "Pizza")).toEqual([two[0]]);
      expect(pasted('Best Gym,"Pulse, LLC",Iron Works, Inc.\nBest Bakery,Mill')).toEqual([["", "Gym", "Pulse, LLC", "Iron Works, Inc."], ["", "Bakery", "Mill"]]);
      expect(pasted("Best Gym: Iron Works, Dallas, TX\nBest Bakery: Mill, 12 Main St\nBest Pizza: Joe’s, Tony’s, Slice House")).toEqual([["", "Gym", "Iron Works"], ["", "Bakery", "Mill"], ["", "Pizza", "Joe’s", "Tony’s", "Slice House"]]);
    });
    it("fifteen names in one category stay together, and an address book is no ballot", () => {
      expect(pasted(`Best Pizza\n${Array.from({ length: 15 }, (_, i) => `Slice ${"ABCDEFGHIJKLMNO"[i]}`).join("\n")}\n\nBest Bakery\nMill`)[0]).toHaveLength(17);
      expect(pasted("Joe’s Pizza\n12 Main St\n555-0134\n\nTony’s\n14 Oak Ave\n555-0199")).toEqual([]);
    });
    it("what a page says around the list is no name, and a long line of finalists is not the page", () => {
      const r = readPasted({ page: [], text: `Best Bakery\nMill\n\nBest Gym\nIron Works\nThank you to all our readers!\nPage 12\n\nBest Coffee Shop\nWinner: Bean Co\nFinalists: Bean Co LLC, Java Hut, ${"Very Long Name ".repeat(7).trim()}\nAdvertise with us! Call 555-0100.` });
      expect(r.categories.map((c) => [c.name, ...c.nominees])).toEqual([["Bakery", "Mill"], ["Gym", "Iron Works"], ["Coffee Shop", "Bean Co", "Java Hut"]]);
      expect(r.unread.filter((u) => !u.page)).toEqual([{ text: "Very Long Name ".repeat(7).trim(), under: ["Coffee Shop"], page: false }]);
      expect(r.unread.filter((u) => u.page).map((u) => u.text).sort()).toEqual(["Advertise with us! Call 555-0100.", "Page 12", "Thank you to all our readers!"]);
    });
  });
  it("AC27 reads bullets, numbers, dashes and rows from a table, alone or mixed", () => {
    const pasted = (text: string) => readPasted({ page: [], text }).categories.map((c) => [c.group, c.name, ...c.nominees]);
    const three = [["", "Pizza", "Joe’s Pizza"], ["", "Bakery", "Mill"], ["", "Florist", "Bloom"]];
    expect(pasted("• Best Pizza\n• Winner – Joe’s Pizza\n• Best Bakery\n• Winner – Mill\n• Best Florist\n• Winner – Bloom")).toEqual(three);
    expect(pasted("1. Pizza - Joe’s Pizza\n2. Bakery - Mill\n3. Florist - Bloom")).toEqual(three);
    expect(pasted("- Best Pizza: Joe’s Pizza\n- Best Bakery: Mill\n- Best Florist: Bloom")).toEqual(three);
    expect(pasted("Best Pizza\tJoe’s Pizza\tTony’s\nBest Bakery\tMill\tFox")).toEqual([["", "Pizza", "Joe’s Pizza", "Tony’s"], ["", "Bakery", "Mill", "Fox"]]);
    expect(pasted("Best Coffee Shop\nWinner: Bean Co\n\nSERVICES\nBest Plumber\tSmith & Sons\tRoto-Rooter\tA1 Drain\nBest Dentist\tDr. Amy Chen\tFamily Dental")).toEqual([["", "Coffee Shop", "Bean Co"], ["Services", "Plumber", "Smith & Sons", "Roto-Rooter", "A1 Drain"], ["Services", "Dentist", "Dr. Amy Chen", "Family Dental"]]);
    expect(pasted("Best of Harborton 2026\nSubscribe today!\n• Best Bakery\nMill\nFox\n1. Best Burger\nMoe’s\n42nd Street Burgers\nBest Coffee Shop\nWinner: Bean Co\nRunner-up: Java Hut")).toEqual([["", "Bakery", "Mill", "Fox"], ["", "Burger", "Moe’s", "42nd Street Burgers"], ["", "Coffee Shop", "Bean Co", "Java Hut"]]);
  });
  it("AC27 names every line it did not take, and every spelling it joined", () => {
    const long = "The Extraordinarily Long Named Coffee Roasting Company and Community Gathering Place of Greater Zanesfield";
    const a = readPasted({ page: [], text: `Best Coffee Shop\nWinner: Bean Co\nFinalists: ${long}, Java Hut\nBest Bakery\nWinner: Mill` });
    expect(a.unread).toEqual([{ text: long, under: ["Coffee Shop"], page: false }]);
    const b = readPasted({ page: [], text: "Best Pizza\nWinner: Joe’s Pizza\nFinalists: Joe’s Pizza LLC, Tony’s\nBest Bakery\nWinner: Mill" });
    expect(b.categories[0]!.nominees).toEqual(["Joe’s Pizza", "Tony’s"]);
    expect(b.joined).toEqual([{ category: "Pizza", kept: "Joe’s Pizza", left: "Joe’s Pizza LLC" }]);
    // One grocer can win category after category. That looks like a button of the page, so it is asked.
    const c = readPasted({ page: [], text: ["Bakery", "Florist", "Pizza", "Coffee Shop", "Dentist", "Plumber", "Gym"].map((x, i) => `Best ${x}\n${["Mill", "Bloom", "Tony’s", "Bean Co", "Dr. Hall", "A1 Drain", "Ironworks"][i]}\nWegner’s`).join("\n") });
    expect(c.unread).toEqual([{ text: "Wegner’s", under: ["Bakery", "Florist", "Pizza", "Coffee Shop", "Dentist", "Plumber", "Gym"], page: false }]);
    // Whatever is pasted, no word of it goes without a trace.
    const mess = `Best Bakery\nMill\n${"Fox ".repeat(30)}\n12 Main Street\nBest Pizza\tJoe’s\t555-0134 call us\nCall Ann on Monday, she knows more about all of this than anybody else here does\nwww.mill.test\nBest Florist\nBloom; Petal; 9 to 5 Flowers\n${Array.from({ length: 14 }, (_, i) => `Flower Shop ${"ABCDEFGHIJKLMN"[i]}`).join("\n")}\nTHE END`;
    const d = readPasted({ page: [], text: mess });
    const all = JSON.stringify(d).toLowerCase();
    for (const word of mess.toLowerCase().match(/[a-z’.]{3,}/g)!) if (word !== "best") expect(all, word).toContain(word);
  });
  it("takes nothing from a page without a list", () => {
    expect(read("We had a lovely year. Thank you to everyone who took part in our little contest.\nSee you next spring.")).toEqual([]);
    expect(read("")).toEqual([]);
  });
});

describe("a ballot that was run with another tool", () => {
  const throwaway = (d: string) => d === "mailinator.com";
  const sample = readCsv(new Uint8Array(readFileSync(new URL("../../public/data/old-ballot-sample.csv", import.meta.url))));
  it("finds the columns of our sample by itself, and what is wrong with it", () => {
    const layout = guessLayout(sample);
    expect(layout.columns.filter((c) => c.role === "time")).toHaveLength(1);
    expect(layout.columns.filter((c) => c.role === "mail")).toHaveLength(1);
    const report = checkOldBallot(sample, layout, { daily: false, throwaway });
    expect(report.ballots).toBeGreaterThan(100);
    expect(report.sums.counted + report.sums.held + report.sums.aside).toBe(report.ballots);
    expect(report.sums.aside).toBeGreaterThan(0);
    expect(report.sums.held).toBeGreaterThan(report.sums.aside);
    expect(report.rises.some((r) => r.place === 1)).toBe(true);
    expect(report.missing).toEqual([]);
  });
  it("never offers a column with names or phone numbers of people as a category", () => {
    const rows = [["Timestamp", "Your name", "Phone", "Best Pizza"], ...Array.from({ length: 30 }, (_, i) => [`5/${1 + (i % 20)}/2027 10:0${i % 10}:00`, i % 2 ? "Ann Lee" : "Bob Ray", "555 0100", i % 3 ? "Joe’s" : "Slate"])];
    expect(guessLayout(rows).columns.map((c) => c.role)).toEqual(["time", "skip", "skip", "choice"]);
  });
  it("says which checks the table does not allow", () => {
    const rows = [["Best Pizza", "Best Bakery"], ...Array.from({ length: 30 }, (_, i) => [i % 3 ? "Joe’s" : "Slate", i % 2 ? "Rise" : "Loaf"])];
    const report = checkOldBallot(rows, guessLayout(rows), { daily: false, throwaway });
    expect(report.missing.sort()).toEqual(["address", "mail", "time"]);
    expect(report.sums.aside).toBe(0);
  });
  it("reads the times Google, Excel and web forms write", () => {
    const noon = Date.UTC(2027, 4, 1, 12);
    for (const t of ["5/1/2027 12:00:00", "2027-05-01 12:00", "2027-05-01T12:00:00Z", "May 1, 2027 at 12:00 PM", "Sat, May 1, 2027 12:00 pm", "05/01/27, 12:00 PM"]) expect(readTime(t), t).toBe(noon);
    expect(readTime("1/5/2027 12:00", true)).toBe(noon);
    for (const t of ["", "Joe’s Pizza", "13/45/2027", "555-0134"]) expect(readTime(t), t).toBeNull();
  });
});
