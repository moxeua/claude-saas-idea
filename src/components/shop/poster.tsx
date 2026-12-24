import { QrCode } from "@/lib/qr";
import { Rosette } from "../rosette";

/** One sheet for the counter. Prints without colours too. */
export function Poster({ url, name, category, ballot, paper, head, foot }: { url: string; name: string; category: string; ballot: string; paper: string; head: string; foot: string }) {
  return (
    <div className="mx-auto flex aspect-[8.5/11] w-full max-w-3xl flex-col items-center border-[14px] border-own bg-paper px-[6%] py-[5%] text-center [print-color-adjust:exact] print:h-[97vh] print:max-w-none print:w-auto">
      <Rosette className="h-[22%]" tails="own" pleats={36} parts={[{ tone: "own", n: 1 }]}><path d="m41 51 7 7 13-15" fill="none" stroke="var(--color-ink)" strokeWidth="5" /></Rosette>
      <p className="mt-[2%] font-head text-[clamp(2rem,9vw,5rem)] leading-none font-extrabold tracking-tight">{head}</p>
      <p className="mt-[3%] font-head text-[clamp(1.2rem,4.500vw,2.500rem)] leading-tight font-extrabold">{name}</p>
      <p className="mt-1 text-[clamp(1rem,2.600vw,1.500rem)]">{category}</p>
      <QrCode text={url} label="Code that opens our page on the ballot" className="mt-auto w-[34%] max-w-64" />
      <p className="mt-[2%] text-[clamp(0.9rem,2.200vw,1.250rem)] font-semibold">{foot}</p>
      <p className="mt-1 text-sm text-muted">{ballot}, by {paper}</p>
    </div>
  );
}
