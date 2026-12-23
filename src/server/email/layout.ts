import "server-only";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface Mail {
  subject: string;
  /** Shown in the inbox next to the subject. */
  preview: string;
  heading: string;
  /** Paragraphs. Blank strings are skipped. */
  text: string[];
  facts?: [string, string][];
  button?: { label: string; url: string };
  after?: string[];
  /** Small print: why the reader got this. */
  footer: string;
  unsubscribe?: string;
}

export function renderMail(mail: Mail): { subject: string; html: string; body: string } {
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:#17191d">${esc(t).replace(/\n/g, "<br>")}</p>`;
  const cell = "padding:8px 0;border-bottom:1px solid #d5d9d6;font-size:15px;line-height:22px";
  const text = mail.text.filter(Boolean);
  const after = (mail.after ?? []).filter(Boolean);
  const facts = mail.facts?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-top:1px solid #d5d9d6;width:100%">${mail.facts.map(([k, v]) => `<tr><td style="${cell};color:#565c5e">${esc(k)}</td><td style="${cell};color:#17191d;text-align:right">${esc(v)}</td></tr>`).join("")}</table>`
    : "";
  const button = mail.button ? `<p style="margin:0 0 24px"><a href="${esc(mail.button.url)}" style="display:inline-block;background:#2b3fd1;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;line-height:24px;padding:12px 20px;border-radius:4px">${esc(mail.button.label)}</a></p>` : "";
  const stop = mail.unsubscribe ? ` <a href="${esc(mail.unsubscribe)}" style="color:#565c5e">Stop these tips</a>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(mail.subject)}</title></head><body style="margin:0;background:#e9ecea;font-family:Verdana,Geneva,'Segoe UI',sans-serif"><div style="display:none;max-height:0;overflow:hidden">${esc(mail.preview)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d5d9d6"><tr><td style="padding:32px"><h1 style="margin:0 0 20px;font-size:22px;line-height:30px;color:#17191d">${esc(mail.heading)}</h1>${text.map(p).join("")}${facts}${button}${after.map(p).join("")}</td></tr></table><p style="max-width:560px;margin:16px auto 0;font-size:13px;line-height:20px;color:#565c5e;text-align:left">${esc(mail.footer)}${stop}</p></td></tr></table></body></html>`;
  const body = [
    mail.heading,
    ...text,
    ...(mail.facts ?? []).map(([k, v]) => `${k}: ${v}`),
    mail.button ? `${mail.button.label}: ${mail.button.url}` : "",
    ...after,
    `--\n${mail.footer}${mail.unsubscribe ? `\nStop these tips: ${mail.unsubscribe}` : ""}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { subject: mail.subject.replace(/[\r\n]+/g, " ").slice(0, 200), html, body };
}
