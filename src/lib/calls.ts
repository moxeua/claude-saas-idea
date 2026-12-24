/** Where a call to a business stands. */
export const CALL_STATES = {
  open: "Not called",
  called: "Called",
  maybe: "Thinks about it",
  yes: "Said yes",
  no: "Said no",
} as const;
export type CallState = keyof typeof CALL_STATES;
