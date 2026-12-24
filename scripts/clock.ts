/** Moves the time this script lives in, so that what it writes carries believable dates. Never used by the app. */
const Real = Date;
let shift = 0;
class Moved extends Real {
  constructor(...a: unknown[]) {
    if (a.length) super(...(a as [number]));
    else super(Real.now() + shift);
  }
  static override now() {
    return Real.now() + shift;
  }
}
export function moveClock(to: number | null): void {
  shift = to === null ? 0 : to - Real.now();
  globalThis.Date = (to === null ? Real : Moved) as DateConstructor;
}
