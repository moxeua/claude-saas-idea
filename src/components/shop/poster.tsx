import { QrCode } from "@/lib/qr";
import { Rosette } from "../rosette";

/** One sheet for the counter. Prints without colours too. */
export function Poster({ url, name, category, ballot, paper, head, foot }: { url: string; name: string; category: string; ballot: string; paper: string; head: string; foot: string }) {
  return (
    <div className="@container mx-auto w-full max-w-3xl print:max-w-none">
      <div className="mx-auto flex aspect-[8.5/11] w-full flex-col items-center border-[1.8cqw] border-own bg-paper px-[6%] py-[5%] text-center [print-color-adjust:exact] print:h-[97vh] print:w-auto">
        <Rosette className="h-[22%]" tails="own" pleats={36} parts={[{ tone: "own", n: 1 }]}><path d="m41 51 7 7 13-15" fill="none" stroke="var(--color-ink)" strokeWidth="5" /></Rosette>
        <p className="mt-[2%] font-head text-[11cqw] leading-none font-extrabold tracking-tight">{head}</p>
        <p className="mt-[3%] font-head text-[5.4cqw] leading-tight font-extrabold">{name}</p>
        <p className="mt-1 text-[3.4cqw]">{category}</p>
        <QrCode text={url} label="Code that opens our page on the ballot" className="mt-auto w-[34%] max-w-64" />
        <p className="mt-[2%] text-[2.8cqw] font-semibold">{foot}</p>
        <p className="mt-1 text-[2.1cqw] text-muted">{ballot}, by {paper}</p>
      </div>
    </div>
  );
}
