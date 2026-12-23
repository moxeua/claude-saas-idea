"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { seen } from "../seen";

export function PageSeen() {
  const path = usePathname();
  useEffect(() => {
    let from = "";
    try {
      from = document.referrer ? new URL(document.referrer).hostname : "";
    } catch {}
    const source = new URLSearchParams(location.search).get("utm_source");
    seen("page_viewed", { ...(from && from !== location.hostname ? { from: from.slice(0, 40) } : {}), ...(source ? { source: source.slice(0, 40) } : {}) });
  }, [path]);
  return null;
}
