import { SettingsNav } from "@/components/app/tabs";
import { PageTitle } from "@/components/ui";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="grid gap-4"><PageTitle>Settings</PageTitle><SettingsNav /></div>
      <div className="grid max-w-3xl gap-12">{children}</div>
    </>
  );
}
