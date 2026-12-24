# S3 Design system

**Direction:** a county fair's ribbon table and a printed ballot. White paper, thick black rules, one honest blue, red and gold used like ribbon.

**The signature:** the rosette. One pleat per category at the foot of the ballot, filled as the reader picks; the same shape shows the count (counted, held, set aside) and the winners' ribbons. It is drawn from data, never as decoration.

**Not like the others:** no card grids, no gradients, no stock pictures, no rounded boxes with shadows. Lists sit on 3 px ink rules like a printed form.

| Token | Value | Used for |
|---|---|---|
| paper / field / field-deep | #ffffff / #eaf0fb / #d8e2f6 | page, areas, pressed areas |
| ink / muted | #10162b / #4c5570 | text |
| line / edge | #cdd6ea / #7b86a3 | dividers, borders of fields (3:1) |
| blue / deep / wash | #1b3fc4 / #122c8f / #e4ebfd | actions, "counted" |
| red / wash / ink | #c4232f / #fde9ea / #93141f | problems, "set aside" |
| gold / deep / wash / ink | #f6b826 / #d99a05 / #fff3d1 / #6a4700 | "held", first place |
| own / own-wash | the publisher's colour | their public pages; darkened until white text on it and it on its wash reach 4.5:1 (`src/lib/colour.ts`) |

**Type:** Hepta Slab for headings, Public Sans for everything else, both from our own server. The stand-in for headings has the same width, so nothing jumps when the font arrives (layout shift 0.001 on a slow phone).

**Size:** text never under 13 px; targets 44 px or more; radius 3 px.

**Contrast:** `tests/unit/basics.test.ts` computes every pair of text and ground that the tokens allow and fails under 4.5:1 (3:1 for borders of fields).

**Words:** plain, short, American spelling; no exclamation marks; a problem says what happened and what to do. "Set aside", never "fraud".

**Colour is never alone:** counted, held and set aside also differ in shape or label; paid entries say "Paid".

**Dark mode:** none. The pages stand for a printed ballot; the publisher's colour is tuned for white. A choice, not an oversight.

The living source is `@theme` in `src/app/globals.css`. Every screen exists in the running app (`npm run seed:demo && npm run dev`), so there is no separate file of drawings.
