import "server-only";
import { env } from "../env";
import type { Mail } from "./layout";

const url = (path: string) => `${env().APP_URL}${path}`;
const ACCOUNT = "You get this because you have a Passmuster account.";
const n = (x: number) => x.toLocaleString("en-US");
const leads = (x: number) => `${n(x)} ${x === 1 ? "lead" : "leads"}`;
const hello = (name: string) => `Hello ${name || "there"},`;

export const templates = {
  verify: (d: { name: string; token: string }): Mail => ({
    subject: "Confirm your email address",
    preview: "One click, then you can send deliveries to clients.",
    heading: "Confirm your email address",
    text: [hello(d.name), "Confirm this address so you can send deliveries to clients and invite colleagues. The link works for 24 hours."],
    button: { label: "Confirm address", url: url(`/verify?token=${d.token}`) },
    after: ["If you did not create an account, ignore this email and nothing will happen."],
    footer: "Someone used this address to sign up for Passmuster.",
  }),
  welcome: (d: { name: string; trialEnds: string }): Mail => ({
    subject: "Check your first file",
    preview: "The quickest start is a file you already delivered.",
    heading: "Check your first file",
    text: [
      hello(d.name),
      "The quickest way to see if Passmuster helps is a file you already sent. Create a campaign with that client's spec, upload the file, and compare the result with what the client refused.",
      `Your workspace has every Team feature until ${d.trialEnds}. After that it moves to the Free plan. You did not give a card, so nothing can be charged.`,
    ],
    button: { label: "Create a campaign", url: url("/app/campaigns/new") },
    after: ["If something is unclear, reply to this email."],
    footer: ACCOUNT,
  }),
  setup: (d: { name: string; unsubscribe: string }): Mail => ({
    subject: "Stuck on the first file?",
    preview: "Three things people usually need.",
    heading: "Stuck on the first file?",
    text: [
      hello(d.name),
      "You have a workspace, but no file has been checked yet. These usually help:",
      "Any column names work. You match them once when you upload.\nYou can start with two or three rules and add the rest later.\nTo look around first, the free checker has a sample file with invented leads.",
    ],
    button: { label: "Check a file", url: url("/app") },
    after: ["If Passmuster does not fit how you work, reply and say why. That helps too."],
    footer: ACCOUNT,
    unsubscribe: d.unsubscribe,
  }),
  trialEnding: (d: { name: string; ends: string; used: number; freeLeads: number }): Mail => ({
    subject: `Your trial ends on ${d.ends}`,
    preview: "Your campaigns and records stay where they are.",
    heading: `Your trial ends on ${d.ends}`,
    text: [hello(d.name), `You have checked ${leads(d.used)} this month. The Free plan covers ${n(d.freeLeads)} a month and two active campaigns.`, "If you do nothing, the workspace moves to Free. Campaigns, deliveries and refusals stay. Links you sent to clients keep working."],
    button: { label: "See plans", url: url("/app/settings/billing") },
    footer: ACCOUNT,
  }),
  trialEnded: (d: { name: string; freeLeads: number }): Mail => ({
    subject: "Your workspace is now on the Free plan",
    preview: "Nothing was deleted.",
    heading: "Your workspace is now on the Free plan",
    text: [hello(d.name), `The trial is over and nothing was deleted. You can check ${n(d.freeLeads)} leads a month in two active campaigns. Choose a plan when you need more.`],
    button: { label: "See plans", url: url("/app/settings/billing") },
    footer: ACCOUNT,
  }),
  delivery: (d: { from: string; campaign: string; count: number; due: string; link: string; message: string; passcode: boolean }): Mail => ({
    subject: `${leads(d.count)} for ${d.campaign}`,
    preview: `From ${d.from}. Review by ${d.due}.`,
    heading: `${d.from} delivered ${leads(d.count)}`,
    text: [d.message, "Every lead was compared with your campaign spec before it was sent. You can download the file, and refuse leads that do not fit, on one page. No account is needed.", d.passcode ? "The page asks for a passcode. The sender will give it to you separately." : ""],
    facts: [["Campaign", d.campaign], ["Leads", n(d.count)], ["Review by", d.due]],
    button: { label: "Open the delivery", url: d.link },
    footer: `${d.from} sent this through Passmuster. The link gives access to personal data, so do not forward it outside your team.`,
  }),
  windowClosing: (d: { from: string; campaign: string; waiting: number; due: string; link: string; autoAccept: boolean }): Mail => ({
    subject: `Review by ${d.due}: ${d.campaign}`,
    preview: `${leads(d.waiting)} not reviewed yet.`,
    heading: "The review period is about to end",
    text: [`${leads(d.waiting)} from ${d.from} ${d.waiting === 1 ? "has" : "have"} not been reviewed. The review period ends on ${d.due}.`, d.autoAccept ? "Leads that are not refused by then count as accepted." : ""],
    button: { label: "Open the delivery", url: d.link },
    footer: `${d.from} sent this through Passmuster.`,
  }),
  reviewed: (d: { client: string; campaign: string; accepted: number; refused: number; unsupported: number; link: string }): Mail => ({
    subject: `${d.client} reviewed ${d.campaign}`,
    preview: `${n(d.accepted)} accepted, ${n(d.refused)} refused.`,
    heading: `${d.client} reviewed your delivery`,
    text: [d.refused === 0 ? "No lead was refused." : d.unsupported > 0 ? `${leads(d.unsupported)} of the refused ${d.unsupported === 1 ? "meets" : "meet"} the spec, going by the file. Look at those before you agree to replace them.` : "Answer each refusal to keep the count of replacements right."],
    facts: [["Accepted", n(d.accepted)], ["Refused", n(d.refused)]],
    button: { label: d.refused ? "Answer refusals" : "Open campaign", url: d.link },
    footer: ACCOUNT,
  }),
  usageWarning: (d: { used: number; limit: number; plan: string }): Mail => ({
    subject: `You have used ${Math.floor((d.used / d.limit) * 100)}% of this month's leads`,
    preview: `${n(d.used)} of ${n(d.limit)} on the ${d.plan} plan.`,
    heading: `${n(d.used)} of ${n(d.limit)} leads used`,
    text: [`Your ${d.plan} plan covers ${n(d.limit)} checked leads a month. When they are used up, new files wait until next month or a bigger plan. Deliveries, client pages and refusals keep working.`],
    button: { label: "See usage and plans", url: url("/app/settings/billing") },
    footer: ACCOUNT,
  }),
  usageBlocked: (d: { limit: number; plan: string }): Mail => ({
    subject: "This month's leads are used up",
    preview: "New files are waiting. Everything else works.",
    heading: "This month's leads are used up",
    text: [`A file could not be checked because it would go over the ${n(d.limit)} leads in the ${d.plan} plan. The count starts again on the first of next month. Everything already in Passmuster keeps working.`],
    button: { label: "See plans", url: url("/app/settings/billing") },
    footer: ACCOUNT,
  }),
  paymentFailed: (d: { plan: string }): Mail => ({
    subject: "Your payment did not go through",
    preview: "Update the card to keep your plan.",
    heading: "Your payment did not go through",
    text: [`The latest payment for the ${d.plan} plan failed. This is usually an expired card. Paddle, our payment partner, will try again over the next days. Your plan keeps working in the meantime.`],
    button: { label: "Update payment details", url: url("/app/settings/billing") },
    footer: ACCOUNT,
  }),
  canceled: (d: { plan: string; ends: string }): Mail => ({
    subject: "Your plan is canceled",
    preview: `It stays active until ${d.ends}.`,
    heading: "Your plan is canceled",
    text: [`The ${d.plan} plan stays active until ${d.ends}. Then the workspace moves to Free. Your records stay, and you can come back at any time.`, "What made you stop? One sentence in reply to this email would help."],
    button: { label: "Open billing", url: url("/app/settings/billing") },
    footer: ACCOUNT,
  }),
  invite: (d: { by: string; workspace: string; token: string }): Mail => ({
    subject: `${d.by} invited you to ${d.workspace}`,
    preview: "Join the workspace on Passmuster.",
    heading: `Join ${d.workspace}`,
    text: [`${d.by} invited you to work together in Passmuster, where the team checks leads before they go to clients. The invitation works for 7 days.`],
    button: { label: "Accept invitation", url: url(`/invite/${d.token}`) },
    footer: "If you do not know the sender, ignore this email.",
  }),
  reset: (d: { token: string }): Mail => ({
    subject: "Choose a new password",
    preview: "The link works for one hour.",
    heading: "Choose a new password",
    text: ["Someone asked to reset the password for this address. The link works for one hour and can be used once."],
    button: { label: "Choose a new password", url: url(`/reset?token=${d.token}`) },
    after: ["If it was not you, ignore this email. Your password stays the same."],
    footer: ACCOUNT,
  }),
  passwordChanged: (d: { when: string }): Mail => ({
    subject: "Your password was changed",
    preview: "All other devices were signed out.",
    heading: "Your password was changed",
    text: [`Your password was changed on ${d.when}. All other devices were signed out.`, "If it was not you, reset the password now and write to support."],
    button: { label: "Reset password", url: url("/forgot") },
    footer: ACCOUNT,
  }),
  supportReceived: (d: { topic: string }): Mail => ({
    subject: "We have your message",
    preview: "A person will reply by email.",
    heading: "We have your message",
    text: [`Thank you for writing about "${d.topic}". A person reads every message and will reply to this address.`],
    footer: "You get this because you wrote to Passmuster support.",
  }),
  supportNew: (d: { from: string; topic: string; message: string }): Mail => ({
    subject: `Support: ${d.topic}`,
    preview: d.from,
    heading: d.topic,
    text: [`From ${d.from}`, d.message],
    button: { label: "Open inbox", url: url("/admin/support") },
    footer: "Sent to the support address of Passmuster.",
  }),
  referralJoined: (d: { leads: number; until: string }): Mail => ({
    subject: `${n(d.leads)} extra leads a month`,
    preview: "A referred team checked their first file.",
    heading: `You have ${n(d.leads)} extra leads a month`,
    text: [`A referred team has checked their first file. Both workspaces now get ${n(d.leads)} more leads every month until ${d.until}.`],
    button: { label: "Open Passmuster", url: url("/app") },
    footer: ACCOUNT,
  }),
} as const;

export type TemplateName = keyof typeof templates;
