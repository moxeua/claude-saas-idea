import type { Metadata } from "next";
import { CopyField } from "@/components/forms";
import { CopyText } from "@/components/site/copy-text";
import { DownloadLink, Notice } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { QrCode } from "@/lib/qr";
import { staffBallot } from "@/server/desk";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Share" };

function Part({ title, children, lead }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-4 border-t border-line pt-6 md:grid-cols-[16rem_minmax(0,1fr)]">
      <div><h2 className="text-lg">{title}</h2><p className="mt-1 text-sm text-muted">{lead}</p></div>
      <div className="grid content-start gap-4">{children}</div>
    </section>
  );
}

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ballot: b, publication: p, phase } = await staffBallot(id);
  const path = `${p.slug}/${b.slug}`;
  const url = `${env().APP_URL}/${path}`;
  const code = `<script src="${env().APP_URL}/embed.js" data-ballot="${path}" async></script>`;
  const day = (d: Date | null) => (d ? longDate(d, p.timezone) : "the closing day");
  const poll = b.kind === "poll";
  const nominating = b.rules.nominations && ["draft", "soon", "nominate"].includes(phase);
  const letter = nominating
    ? `Who is the best in ${p.place}? You decide.\n\nNominations for ${b.title} are open until ${day(b.nominateUntil)}. Name your favorite places and people here:\n${url}\n\nThe most nominated names go on to the vote on ${day(b.voteFrom)}.`
    : `Voting for ${b.title} is open until ${day(b.voteUntil)}.\n\nPick your favorites here:\n${url}\n\nEvery vote is confirmed by email, and after the count you can check how yours was counted.`;
  const shop = nominating
    ? `Hello,\n\nReaders of ${p.name} are nominating the best of ${p.place}. If your customers like you, ask them to name you by ${day(b.nominateUntil)}:\n\n${url}\n\nThe most nominated names go on to the vote on ${day(b.voteFrom)}. Buying an ad does not change who gets there.\n\n${p.name}`
    : `Hello,\n\nYour name is on the ballot of ${b.title}. Find your category, open your name and press "Is this your business?". You get a poster for the counter and pictures to post, for free.\n\n${url}\n\n${p.name}`;
  const fewer = `This year every vote for ${b.title} is confirmed by email, and each reader has one ballot. Repeated votes do not count, and votes that look bought are checked. So the number of votes will probably be smaller than last year. We will publish how many counted, how many did not, and why.`;
  return (
    <>
      {!b.publishedAt && <Notice>The ballot is not public yet. These links work from the moment you make it public.</Notice>}
      <Part title="Link" lead="For your newsletter, posts and mails."><CopyField label="Link to the ballot" value={url} /></Part>
      <Part title="On your own website" lead="One line of code. It grows with the ballot, and readers never leave your site."><CopyField label="Code for your website" value={code} /></Part>
      <Part title="In print" lead="The code opens the ballot. Prints sharply at any size.">
        <div className="flex flex-wrap items-end gap-6"><QrCode text={url} label="Code that opens the ballot" className="size-40 border border-line" /><DownloadLink href={`/app/export/${id}/code`}>Download for print (SVG)</DownloadLink></div>
      </Part>
      {!poll && (
        <>
          <Part title="Pictures to post" lead="In your color, with the date.">
            <div className="flex flex-wrap items-end gap-5">
              {(["wide", "square", "story"] as const).map((s) => (
                <a key={s} href={`/api/picture/${path}?shape=${s}&download=1`} download={`${b.slug}-${s}.png`} className="grid gap-1.5 text-sm font-semibold underline underline-offset-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.publishedAt && <img src={`/api/picture/${path}?shape=${s}`} alt="" loading="lazy" className={{ wide: "h-28", square: "h-40", story: "h-56" }[s] + " w-auto border border-line"} />}
                  {{ wide: "Wide", square: "Square", story: "Story" }[s]}
                </a>
              ))}
            </div>
          </Part>
          <Part title="Text for your newsletter" lead="Change it as you like."><CopyText text={letter} label="Copy the text" /></Part>
          <Part title="About the number of votes" lead="Print it before voting opens. An open form counts everything, so last year’s number was probably higher."><CopyText text={fewer} label="Copy the note" /></Part>
          <Part title="Mail to the businesses" lead="Businesses bring the most voters. Send it to the ones you know."><CopyText text={shop} label="Copy the mail" /></Part>
        </>
      )}
    </>
  );
}
