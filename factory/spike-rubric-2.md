# Second candidate, feasibility spike: written before running

Candidate: tell the ad platforms which leads became customers. A small script on the website remembers the ad click; when
someone fills in a form it turns the email into a one-way code in the visitor's own browser; when the CRM later says
"deal won", the two codes are matched and the ad platforms are told.

Question 1: on real businesses' contact, quote and demo pages, can a script on the page read the email field?
Inputs: 32 real companies that sell through a form (software, agencies, home services, law, solar, education, payroll).
One visit each. No form is filled in or sent.

| Result for a site | Meaning |
|---|---|
| direct | An email field is in the page itself (or in a shadow root or a same-site frame): the script can read it |
| known embed | The form sits in another company's frame that announces a submission to the page (HubSpot, Typeform, Calendly, Tally, Jotform and similar) |
| closed | Another company's frame that tells the page nothing |
| none | No email form found on the pages visited (phone or zip code first, or a chat) |
| wall | Bot protection stopped the visit |

Pass: direct + known embed is at least 80% of the sites where a form was found, and direct alone at least 60%.

Question 2: with real form plugins (WordPress: Contact Form 7, WPForms, Fluent Forms, Forminator, Ninja Forms,
Formidable) does the script tie an ad click to a real submission, without breaking it?
Pass: all six, and the form's own success message still appears.

Fail on either means the idea is dropped or reshaped.
