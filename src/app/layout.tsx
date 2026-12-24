import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { env } from "@/server/env";
import { fonts } from "./fonts";
import "./globals.css";

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: "Fairest: best-of ballots readers can check", template: "%s | Fairest" },
    description: "Run the yearly “best of our town” vote for your paper or magazine. Readers confirm by email, bought votes are held back, and a public page shows how the votes were counted.",
    applicationName: "Fairest",
    openGraph: { type: "website", siteName: "Fairest", images: [{ url: "/api/og", width: 1200, height: 630, alt: "Fairest: the best-of ballot that comes with the proof" }] },
    twitter: { card: "summary_large_image" },
  };
}
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every script needs the nonce of its request, so no page can be made ahead of time.
  await connection();
  return (
    <html lang="en" className={fonts}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded focus:bg-paper focus:px-4 focus:py-3 focus:font-semibold">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
