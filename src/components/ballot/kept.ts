"use client";
import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
/** Safari and strict browsers can refuse storage. The page then simply forgets. */
const get = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const set = (key: string, value: string | null) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { memory.set(key, value); } };
const memory = new Map<string, string | null>();

/** Picks survive a reload before they are sent. They stay on this device. */
export function useKept(key: string): [Record<string, string>, (next: Record<string, string>) => void, () => void] {
  const raw = useSyncExternalStore(
    (run) => { listeners.add(run); window.addEventListener("storage", run); return () => { listeners.delete(run); window.removeEventListener("storage", run); }; },
    () => memory.get(key) ?? get(key) ?? "{}",
    () => "{}",
  );
  let value: Record<string, string> = {};
  try { value = JSON.parse(raw) as Record<string, string>; } catch { /* Not ours. */ }
  const save = useCallback((next: Record<string, string>) => { const text = JSON.stringify(next); memory.set(key, text); set(key, text); for (const l of listeners) l(); }, [key]);
  const clear = useCallback(() => { memory.set(key, "{}"); set(key, null); for (const l of listeners) l(); }, [key]);
  return [value, save, clear];
}

let opened = 0;
let active = 0;
let since = 0;
/** How long the page was really in front of the reader. */
export function startClock(): () => void {
  opened ||= Date.now();
  since = document.visibilityState === "visible" ? Date.now() : 0;
  const change = () => { if (document.visibilityState === "visible") since = Date.now(); else if (since) { active += Date.now() - since; since = 0; } };
  document.addEventListener("visibilitychange", change);
  return () => { change(); document.removeEventListener("visibilitychange", change); };
}
/** What we send along with a vote, to tell many readers from one. It is listed on the privacy page. */
export function visit() {
  let device = get("fr:device");
  if (!device) { device = crypto.randomUUID(); set("fr:device", device); if (get("fr:device") !== device) device = null; }
  let zone: string | null = null;
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone.slice(0, 60); } catch { /* Unknown. */ }
  const look = [screen.width, screen.height, devicePixelRatio, navigator.hardwareConcurrency ?? 0, navigator.languages?.join(",") ?? "", navigator.maxTouchPoints].join("|").slice(0, 200);
  return { opened: opened || Date.now(), activeMs: Math.round(Math.min(86_400_000, active + (since ? Date.now() - since : 0))), device, look, zone };
}
