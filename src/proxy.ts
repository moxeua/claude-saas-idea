import { NextResponse, type NextRequest } from "next/server";

const dev = process.env.NODE_ENV === "development";
const PRIVATE = /^\/(app|admin|shop|look|api|invite|verify|reset|unsubscribe|suspended)(\/|$)/;
/** Pictures say themselves how long they can be kept. */
const OPEN = /^\/api\/(image|picture|badge)\//;

/** Security headers for every page. Scripts only run with this request's nonce. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const path = request.nextUrl.pathname;
  const paddle = path.startsWith("/app/settings/billing");
  // Ballots sit inside the publisher's own website.
  const embed = path.startsWith("/embed/");
  // Links in a mail, a voter's proof and a shop's key are secrets in the address.
  const secret = PRIVATE.test(path) || path.endsWith("/confirm");
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}${paddle ? " https://cdn.paddle.com" : ""}`,
    // Inline style attributes set widths and positions. They cannot run code.
    `style-src 'self' 'unsafe-inline'${paddle ? " https://cdn.paddle.com" : ""}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}${paddle ? " https://*.paddle.com" : ""}`,
    `frame-src ${paddle ? "https://*.paddle.com" : "'none'"}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${embed ? "*" : "'none'"}`,
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("x-path", path);
  headers.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers } });
  const set = (k: string, v: string) => response.headers.set(k, v);
  set("content-security-policy", csp);
  set("x-content-type-options", "nosniff");
  set("referrer-policy", secret ? "no-referrer" : "strict-origin-when-cross-origin");
  set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  if (!embed) set("cross-origin-opener-policy", paddle ? "same-origin-allow-popups" : "same-origin");
  if (request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https") set("strict-transport-security", "max-age=31536000; includeSubDomains");
  if (secret && !OPEN.test(path)) {
    set("x-robots-tag", "noindex, nofollow");
    set("cache-control", "private, no-store");
  } else if (embed) set("x-robots-tag", "noindex");
  return response;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|data/|embed.js|favicon.ico|icon.svg).*)", missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }] }],
};
