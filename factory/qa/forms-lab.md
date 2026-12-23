# Feasibility test, question 2: does it catch a real submission? (2026-12-23)

Rubric, written first: `factory/spike-rubric-2.md`. A real WordPress in Docker with six real form plugins, latest versions.
A browser arrives with a Google click id in the address, goes to a second page, fills in the form with a Gmail address that
has dots, capitals and a plus sign, and sends it. PASS means: the form still says thank you, the script reported exactly one
lead, with the right code for the email in Google's spelling, tied to the right click, and the email appears nowhere in what was sent.

**6 of 6 PASS**, run https://github.com/moxeua/claude-saas-idea/actions/runs/51454072598 (bar: all six).

| Plugin | Form's own thank-you | Click and email code matched | How the script knew |
|---|---|---|---|
| Contact Form 7 | yes | yes | the form's submit event |
| WPForms Lite | yes | yes | submit event |
| Fluent Forms | yes | yes | submit event |
| Forminator | yes | yes | submit event |
| Ninja Forms | yes | yes | the button, then the form going away (it fires no submit event) |
| Formidable | yes | yes | submit event |

The first run (51453481801) failed 0 of 6 because the script used one letter for two things, so the email code overwrote the
event name. Fixed, and the lab now runs on every change to the script and every Monday.

Not covered: other builders (Webflow, Elementor Pro, Gravity Forms, Wix, Squarespace), forms in frames (HubSpot, Typeform,
Calendly), Safari's own storage limits.
