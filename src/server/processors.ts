import "server-only";
import { emailConnected } from "./email/send";
import { env } from "./env";
import { billingConnected } from "./services/billing";

/** The companies that can touch personal data, read from what is really connected. */
export function processors(): { name: string; does: string; data: string }[] {
  const { LEGAL_HOSTING, POSTHOG_KEY } = env();
  return [
    { name: LEGAL_HOSTING ?? "Hosting and database provider, named here before launch", does: "Runs the app and stores the database", data: "Everything in the service. Voters’ addresses are encrypted before they are stored" },
    ...(emailConnected() ? [{ name: "Resend (Plus Five Five, Inc., USA)", does: "Sends emails", data: "Email addresses and the text of the emails, such as the code for a vote. Not how somebody voted" }] : []),
    ...(billingConnected() ? [{ name: "Paddle (Paddle.com Market Ltd, UK)", does: "Sells the paid plans and handles payments as its own controller", data: "Name, email, billing address and payment details of the publisher who buys. Nothing about voters" }] : []),
    ...(POSTHOG_KEY ? [{ name: "PostHog (PostHog, Inc., USA, EU region)", does: "Counts how the product is used", data: "Event names and internal numbers. No names, no addresses, not how somebody voted" }] : []),
  ];
}
