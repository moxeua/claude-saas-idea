import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

const LOOK = {
  primary: "bg-action text-white hover:bg-action-deep border-action hover:border-action-deep",
  plain: "bg-white text-ink border-edge hover:bg-wash hover:border-ink",
  quiet: "bg-transparent text-action border-transparent hover:bg-action-wash",
  danger: "bg-white text-pink-ink border-pink-ink hover:bg-pink-wash",
} as const;
const SIZE = { md: "min-h-11 px-4.5 text-base", sm: "min-h-9 px-3 text-sm", lg: "min-h-13 px-6 text-lg" } as const;
type Look = { look?: keyof typeof LOOK; size?: keyof typeof SIZE };

export const buttonClass = ({ look = "primary", size = "md" }: Look = {}, extra?: string) =>
  cx("inline-flex items-center justify-center gap-2 rounded border font-semibold leading-tight text-center transition-colors duration-100 disabled:opacity-55", LOOK[look], SIZE[size], extra);

export function Button({ look, size, className, type = "button", ...rest }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonClass({ look, size }, className)} {...rest} />;
}
export function LinkButton({ look, size, className, ...rest }: ComponentProps<typeof Link> & Look) {
  return <Link className={buttonClass({ look, size }, className)} {...rest} />;
}

export function Spinner() {
  return (
    <svg className="spin size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.5A6.5 6.5 0 1 1 1.5 8" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

export type Tone = "white" | "canary" | "pink" | "green" | "blue" | "grey";
const TONES: Record<Tone, string> = {
  white: "bg-white text-ink border-edge",
  canary: "bg-canary text-canary-ink border-canary",
  pink: "bg-pink text-pink-ink border-pink",
  green: "bg-green text-green-ink border-green",
  blue: "bg-action-wash text-action-deep border-action-wash",
  grey: "bg-desk-deep text-ink border-desk-deep",
};
export function Tag({ tone = "grey", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex w-fit items-center rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone], className)}>{children}</span>;
}

const NOTICE: Record<string, string> = {
  info: "bg-action-wash border-action/30",
  warning: "bg-canary-wash border-canary-ink/30",
  problem: "bg-pink-wash border-pink-ink/40",
  done: "bg-green-wash border-green-ink/30",
};
export function Notice({ kind = "info", title, children, action, className, live }: { kind?: keyof typeof NOTICE; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; live?: boolean }) {
  return (
    <div className={cx("rounded border px-4 py-3 text-sm", NOTICE[kind], className)} role={live ? (kind === "problem" ? "alert" : "status") : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-prose flex-1 basis-64">
          {title && <p className="font-semibold">{title}</p>}
          {children && <div className={title ? "mt-0.5" : undefined}>{children}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}

export function Field({ label, hint, error, id, children, optional }: { label: ReactNode; hint?: ReactNode; error?: string; id: string; children: ReactNode; optional?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="-mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm font-semibold text-pink-ink">
          {error}
        </p>
      )}
    </div>
  );
}

export function Sheet({ children, className, as: As = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" } & Omit<ComponentProps<"section">, "ref">) {
  return (
    <As className={cx("sheet min-w-0 p-5 sm:p-7", className)} {...rest}>
      {children}
    </As>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-3 border border-dashed border-edge px-5 py-8 sm:px-8">
      <h2 className="text-lg">{title}</h2>
      {children && <div className="max-w-prose text-muted">{children}</div>}
      {action && <div className="mt-1 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

/** Wide tables scroll inside their own box and can be reached with the keyboard. */
export function Scroll({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("relative overflow-x-auto", className)} role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}

export function PageTitle({ children, lead, action }: { children: ReactNode; lead?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0 max-w-prose">
        <h1 className="text-2xl">{children}</h1>
        {lead && <p className="mt-1 text-muted">{lead}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5 font-head text-lg font-bold tracking-tight [font-stretch:115%]", className)}>
      <svg viewBox="0 0 34 34" className="size-8 shrink-0" aria-hidden="true">
        <path d="M11 2.5h19v23H11z" fill="#f8cdd5" stroke="#17191d" strokeWidth="1.6" />
        <path d="M7.500 5.500h19v23h-19z" fill="#fbeb9b" stroke="#17191d" strokeWidth="1.6" />
        <path d="M4 8.500h19v23H4z" fill="#fff" stroke="#17191d" strokeWidth="1.6" />
        <path d="m8.700 20 3.800 3.800 6.300-8" fill="none" stroke="#2b3fd1" strokeWidth="2.800" />
      </svg>
      Passmuster
    </span>
  );
}
