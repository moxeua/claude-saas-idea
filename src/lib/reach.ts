import type { Result } from "@/server/errors";

/**
 * Calls the server. A phone that lost its signal gets a sentence instead of an error page, and everything that was typed stays.
 * Errors that Next.js throws on purpose, such as a redirect, carry a digest and go on.
 */
export async function reach<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run();
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { ok: false, code: "offline", error: "We could not reach Fairest. Your entries are still here. Check your connection and try again." };
  }
}
