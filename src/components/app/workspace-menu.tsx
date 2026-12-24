"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { logOutAction } from "@/app/(auth)/actions";
import { switchWorkspaceAction } from "@/app/app/actions";

type W = { id: string; name: string };
const item = "block w-full px-4 py-2.5 text-left hover:bg-field";

export function WorkspaceMenu({ current, workspaces, user, admin }: { current: W; workspaces: W[]; user: { name: string; email: string }; admin: boolean }) {
  const box = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) box.current?.removeAttribute("open");
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  useEffect(() => box.current?.removeAttribute("open"), [path]);
  return (
    <details ref={box} className="relative min-w-0">
      <summary className="flex min-h-11 list-none items-center gap-2 rounded px-2 font-semibold hover:bg-field">
        <span className="max-w-36 truncate sm:max-w-64">{current.name}</span>
        <svg viewBox="0 0 12 12" className="size-3 shrink-0" aria-hidden="true">
          <path d="m2 4 4 4.500L10 4" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </summary>
      <div className="absolute right-0 z-40 mt-1 w-72 max-w-[85vw] border border-ink bg-paper text-sm shadow-lift">
        <p className="border-b border-line px-4 py-3">
          <span className="block font-semibold">{user.name}</span>
          <span className="block truncate text-muted">{user.email}</span>
        </p>
        {workspaces.length > 1 && (
          <form action={switchWorkspaceAction} className="border-b border-line py-1">
            <p className="px-4 pt-2 pb-1 text-xs text-muted">Switch workspace</p>
            {workspaces
              .filter((w) => w.id !== current.id)
              .map((w) => (
                <button key={w.id} name="id" value={w.id} className={item}>
                  {w.name}
                </button>
              ))}
          </form>
        )}
        <div className="py-1">
          <Link href="/app/settings" className={`${item} sm:hidden`}>
            Settings
          </Link>
          <Link href="/app/settings/account" className={item}>
            Your account
          </Link>
          <Link href="/app/new-workspace" className={item}>
            New workspace
          </Link>
          <Link href="/support" className={item}>
            Support
          </Link>
          {admin && (
            <Link href="/admin" className={item}>
              Admin
            </Link>
          )}
        </div>
        <form action={logOutAction} className="border-t border-line py-1">
          <button className={item}>Sign out</button>
        </form>
      </div>
    </details>
  );
}
