import { SampleTabs } from "@/components/site/sample-tabs";
import { ownStyle } from "@/lib/colour";
import { sample } from "@/site/sample";

export default function SampleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={ownStyle(sample.b.publication.color)}>
      <div className="bg-gold">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
          <p className="max-w-prose text-sm font-semibold">Sample. Quillhaven, its paper, its shops and its 2,400 voters are invented. The pages and the counting are the real ones.</p>
          <SampleTabs />
        </div>
      </div>
      <p className="border-b border-line"><span className="mx-auto block max-w-5xl px-4 py-4 font-head text-lg font-extrabold sm:px-6">{sample.b.publication.name}</span></p>
      {children}
    </div>
  );
}
