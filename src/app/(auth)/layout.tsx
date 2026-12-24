import Link from "next/link";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="grid min-h-dvh content-start justify-items-center gap-8 bg-field px-4 py-8 sm:py-16">
      <div className="grid w-full max-w-lg gap-8">
        <Link href="/" aria-label="Fairest, home" className="w-fit">
          <Logo />
        </Link>
        <div className="sheet p-6 sm:p-8">{children}</div>
      </div>
    </main>
  );
}
