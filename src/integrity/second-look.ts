/**
 * A second look asks the voters behind a rise, and the other voters of the same category, to confirm once more.
 * People who voted themselves answer at about the same rate whoever they voted for. Mailboxes used once for an order do not answer.
 * It does not matter how many answer, only whether one side answers far less than the other.
 */
/** So many voters of a first place are asked, and the others who come up with them. Enough to see a difference, few enough not to mail a whole town. */
export const FIRST_SAMPLE = 150;
export type Look = { asked: number; answered: number; othersAsked: number; othersAnswered: number };
export type Finding2 = "same" | "fewer" | "too_early";

export function readLook(l: Look): Finding2 {
  if (l.othersAsked < 15 || l.asked < 15 || l.othersAnswered < 6) return "too_early";
  const a = l.answered / l.asked;
  const b = l.othersAnswered / l.othersAsked;
  const p = (l.answered + l.othersAnswered) / (l.asked + l.othersAsked);
  const z = (b - a) / Math.sqrt(p * (1 - p) * (1 / l.asked + 1 / l.othersAsked));
  return a < b * 0.6 && z > 3 ? "fewer" : "same";
}
