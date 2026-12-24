"use client";
import { useState } from "react";
import { ownStyle } from "@/lib/colour";
import { seen } from "../seen";
import { Poster } from "../shop/poster";
import { Button, Field } from "../ui";

const COLOURS = [["Blue", "#1d3cc4"], ["Red", "#b3202a"], ["Green", "#1f6b45"], ["Plum", "#6d2a72"], ["Brown", "#7a4419"], ["Black", "#14182b"]] as const;
const link = (text: string) => { const t = text.trim(); try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return u.hostname.includes(".") ? u.href : null; } catch { return null; } };

export function PosterMaker() {
  const [v, setV] = useState({ name: "", category: "", ballot: "", paper: "", address: "", head: "Vote for us", closes: "", colour: COLOURS[0][1] as string });
  const url = link(v.address);
  const field = (key: "name" | "category" | "ballot" | "paper" | "address" | "head" | "closes", label: string, placeholder: string, max: number, hint?: string) => <Field id={key} label={label} hint={v[key].length >= max ? `That is all the room there is: ${max} letters.` : hint}><input id={key} className="field" value={v[key]} maxLength={max} placeholder={placeholder} onChange={(e) => setV({ ...v, [key]: e.target.value })} aria-describedby={hint || v[key].length >= max ? `${key}-hint` : undefined} /></Field>;
  return (
    <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <form className="grid gap-5 no-print" onSubmit={(e) => { e.preventDefault(); seen("tool_used", { tool: "poster" }); window.print(); }}>
        {field("name", "Your business", "Quill Coffee", 50)}
        {field("category", "The category", "Best Coffee Shop", 60)}
        {field("address", "Link to the ballot", "yourpaper.com/best-of", 400, v.address && !url ? "This is not a web address yet." : "The code on the poster opens it.")}
        {field("ballot", "Name of the vote", "Best of Wren County 2027", 60)}
        {field("paper", "Who runs it", "The Wren County Post", 60)}
        {field("closes", "Last day to vote", "October 19", 40)}
        {field("head", "Headline", "Vote for us", 24)}
        <fieldset>
          <legend className="mb-2 font-semibold">Color</legend>
          <div className="flex flex-wrap gap-2">{COLOURS.map(([name, hex]) => <label key={hex} className="cursor-pointer"><input type="radio" name="colour" className="peer sr-only" checked={v.colour === hex} onChange={() => setV({ ...v, colour: hex })} /><span className="flex min-h-11 items-center gap-2.5 border border-line px-3 peer-checked:border-ink peer-checked:bg-field peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue"><span className="size-5" style={{ background: hex }} aria-hidden="true" />{name}</span></label>)}</div>
        </fieldset>
        <Button type="submit" size="lg" className="w-fit" disabled={!v.name.trim() || !url}>Print, or save as PDF</Button>
        {(!v.name.trim() || !url) && <p className="text-sm text-muted">The poster needs your name and the link.</p>}
      </form>
      <div style={ownStyle(v.colour)} className="lg:sticky lg:top-6">
        <Poster url={url ?? "https://example.com"} name={v.name || "Your business"} category={v.category || "The category"} ballot={v.ballot || "Name of the vote"} paper={v.paper || "the local paper"} head={v.head || "Vote for us"} foot={v.closes ? `Voting closes on ${v.closes}` : "Scan the code to vote"} />
      </div>
    </div>
  );
}
