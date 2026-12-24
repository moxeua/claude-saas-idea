import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { env } from "@/server/env";
import "./globals.css";

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: "Fairest: check leads against the client's spec", template: "%s | Fairest" },
    description: "Lead acceptance software for companies paid per B2B lead. Check a file against the client's campaign spec before delivery, and keep count of refusals, replacements and what you can bill.",
    applicationName: "Fairest",
    openGraph: { type: "website", siteName: "Fairest", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Fairest: check every lead against the client's spec before you deliver it" }] },
    twitter: { card: "summary_large_image" },
  };
}
export const viewport: Viewport = { themeColor: "#e9ecea", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every script needs the nonce of its request, so no page can be made ahead of time.
  await connection();
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded focus:bg-paper focus:px-4 focus:py-3 focus:font-semibold">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
