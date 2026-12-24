import { expect, OPEN, test, WON } from "./helpers";

// The usual slow phone: 1.6 Mbit/s, 150 ms there and back, a processor four times slower than this one.
for (const path of ["/", OPEN, `${WON}/winners`, `${WON}/count`])
  test(`AC25 the main content of ${path} is there within 2.5 seconds on a slow phone`, async ({ page, context }) => {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      new PerformanceObserver((l) => { for (const e of l.getEntries()) (window as unknown as { lcp: number }).lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      let shift = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) (window as unknown as { cls: number }).cls = shift += e.value; }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(800);
    const { lcp, cls } = await page.evaluate(() => ({ lcp: (window as unknown as { lcp: number }).lcp, cls: (window as unknown as { cls?: number }).cls ?? 0 }));
    test.info().annotations.push({ type: "measured", description: `${path}: ${Math.round(lcp)} ms, shift ${cls.toFixed(3)}` });
    console.log(`${path}: main content after ${Math.round(lcp)} ms, layout shift ${cls.toFixed(3)}`);
    expect(lcp).toBeGreaterThan(0);
    expect(lcp).toBeLessThan(2_500);
    expect(cls).toBeLessThan(0.1);
  });
