"use client";
import { useSyncExternalStore } from "react";
import { specSchema, type Spec } from "@/engine/types";

const KEY = "passmuster-spec";
/** Carries a spec from the free tools into the first campaign, in this browser only. */
export function keepSpec(spec: Spec) {
  try {
    localStorage.setItem(KEY, JSON.stringify(spec));
  } catch {
    // Private browsing can refuse storage. The spec then has to be entered again.
  }
}
export function takeSpec(): Spec | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? specSchema.parse(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
export function dropSpec() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

const never = () => () => {};
/** False on the server and during the first render, so both agree. */
export const useHasKeptSpec = () => useSyncExternalStore(never, () => takeSpec() !== null, () => false);
