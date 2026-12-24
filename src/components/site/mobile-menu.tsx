"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function MobileMenu({ links }: { links: readonly (readonly [string, string])[] }) {
  // Remembering where it was opened closes it after a move, without an effect.
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  return (
    <div className="lg:hidden" onKeyDown={(e) => e.key === "Escape" && setOpenOn(null)}>
      <button type="button" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpenOn(open ? null : path)} className="ml-1 inline-flex min-h-9 items-center rounded border border-edge px-3 text-sm font-semibold">
        Menu
      </button>
      <nav id="mobile-menu" aria-label="Main" hidden={!open} className="absolute inset-x-0 top-full z-30 border-y border-line bg-paper shadow-lift">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="block border-b border-line px-5 py-3.5 last:border-0">
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
