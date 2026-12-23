import Link from "next/link";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto grid min-h-dvh w-full max-w-lg content-start gap-8 px-4 py-8 sm:py-16">
      <Link href="/" aria-label="Passmuster, home" className="w-fit">
        <Logo />
      </Link>
      <div>
        <div className="sheet p-6 sm:p-8">{children}</div>
        <div className="perforated" aria-hidden="true" />
      </div>
    </main>
  );
}
