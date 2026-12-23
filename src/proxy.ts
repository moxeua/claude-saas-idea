import { NextResponse, type NextRequest } from "next/server";

const dev = process.env.NODE_ENV === "development";
const PRIVATE = /^\/(app|admin|d|api|invite|verify|reset|unsubscribe|suspended)(\/|$)/;

/** Security headers for every page. Scripts only run with this request's nonce. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const paddle = request.nextUrl.pathname.startsWith("/app/settings/billing");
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
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("x-path", request.nextUrl.pathname);
  headers.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers } });
  const set = (k: string, v: string) => response.headers.set(k, v);
  set("content-security-policy", csp);
  set("x-content-type-options", "nosniff");
  // Client links are secrets in the address, so no page may pass its address on.
  set("referrer-policy", PRIVATE.test(request.nextUrl.pathname) ? "no-referrer" : "strict-origin-when-cross-origin");
  set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  set("cross-origin-opener-policy", paddle ? "same-origin-allow-popups" : "same-origin");
  if (request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https") set("strict-transport-security", "max-age=31536000; includeSubDomains");
  if (PRIVATE.test(request.nextUrl.pathname)) {
    set("x-robots-tag", "noindex, nofollow");
    set("cache-control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|data/|samples/|favicon.ico|icon.svg).*)", missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }] }],
};
