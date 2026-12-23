import { SettingsNav } from "@/components/app/tabs";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[12rem_minmax(0,1fr)]">
      <SettingsNav />
      <div className="grid min-w-0 content-start gap-7">{children}</div>
    </div>
  );
}
