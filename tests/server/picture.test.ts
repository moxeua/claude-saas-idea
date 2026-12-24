import { describe, expect, it, vi } from "vitest";
import { drawable, picture } from "@/server/picture";

describe("pictures to post", () => {
  it("are drawn with our own letters only, whatever the name has in it", async () => {
    const asked = vi.spyOn(globalThis, "fetch");
    for (const name of ["Grounds for Celebration ☕", "The Courier 📰 👩🏽‍🍳", "Café Ærø & Søn’s “Łódź”", "東京 Ramen", "ร้าน"]) {
      const r = await picture({ shape: "wide", colour: "#1b3fc4", top: name, big: name, small: `Vote for us: ${name}`, foot: "fairest.test/paper/vote" });
      const png = Buffer.from(await r.arrayBuffer());
      expect(png.subarray(1, 4).toString(), name).toBe("PNG");
      expect(png.length).toBeGreaterThan(5_000);
    }
    expect(asked.mock.calls.filter(([to]) => /^https?:/.test(String(to)))).toEqual([]);
    asked.mockRestore();
    expect(drawable("Grounds for Celebration ☕")).toBe("Grounds for Celebration");
    expect(drawable("Café Ærø & Søn’s “Łódź”")).toBe("Café Ærø & Søn’s “Łódź”");
  });
});
