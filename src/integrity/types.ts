/** What we know about how one confirmed voter voted. No names, no raw addresses: networks and devices are codes that differ per ballot. */
export type Trace = {
  id: string;
  /** When the ballot was opened and when the email was confirmed, in milliseconds. */
  opened: number;
  confirmed: number;
  /** Time the ballot was in front of them. */
  activeMs: number;
  mail: { box: string; domain: string; shape: string; throwaway: boolean };
  net: { address: string; country: string | null; region: string | null; zone: string | null; hosting: boolean };
  device: { id: string; look: string; zone: string | null };
  picks: Record<string, string>;
};
/** Where the readers live. */
export type Area = { country: string | null; region: string | null; zone: string };

export type Reason =
  | "same_mailbox" | "throwaway_mail" | "same_device" | "twin_devices" | "crowded_network" | "data_center" | "private_domain"
  | "rushed" | "abroad" | "wrong_clock" | "out_of_region" | "night" | "steady_rhythm" | "mailbox_pattern" | "copied_ballot" | "crowd";
export type Finding = { reason: Reason; points: number; about?: string };
export type Status = "counted" | "check" | "aside";
export type Verdict = { id: string; status: Status; points: number; findings: Finding[] };
