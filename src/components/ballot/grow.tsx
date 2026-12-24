"use client";
import { useEffect } from "react";

/** Tells the page around us how tall we are, and sends links to a new tab. */
export function Grow() {
  useEffect(() => {
    const tell = () => parent.postMessage({ fairest: "height", height: Math.ceil(document.documentElement.getBoundingClientRect().height) }, "*");
    const watch = new ResizeObserver(tell);
    watch.observe(document.documentElement);
    tell();
    const out = (e: MouseEvent) => { const a = (e.target as Element).closest("a"); if (a?.href && !a.getAttribute("href")!.startsWith("#")) { a.target = "_blank"; a.rel = `${a.rel} noopener`.trim(); } };
    document.addEventListener("click", out, true);
    return () => { watch.disconnect(); document.removeEventListener("click", out, true); };
  }, []);
  return null;
}
