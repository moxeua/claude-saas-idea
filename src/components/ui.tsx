import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Mark } from "./rosette";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

const LOOK = {
  primary: "bg-blue text-paper hover:bg-blue-deep border-blue hover:border-blue-deep",
  plain: "bg-paper text-ink border-ink hover:bg-ink hover:text-paper",
  quiet: "bg-transparent text-blue border-transparent hover:bg-blue-wash",
  danger: "bg-paper text-red-ink border-red-ink hover:bg-red-wash",
  /** In the publisher's colour, on public pages. */
  own: "bg-own text-paper border-own hover:brightness-90",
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

/** A file, so the browser fetches it itself instead of the router. */
export function DownloadLink({ look = "plain", size = "sm", className, ...rest }: ComponentProps<"a"> & Look) {
  return <a className={buttonClass({ look, size }, className)} {...rest} />;
}

export function Spinner() {
  return (
    <svg className="spin size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.5A6.5 6.5 0 1 1 1.5 8" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

export type Tone = "blue" | "gold" | "red" | "grey" | "white" | "ink";
const TONES: Record<Tone, string> = {
  blue: "bg-blue-wash text-blue-deep",
  gold: "bg-gold-wash text-gold-ink",
  red: "bg-red-wash text-red-ink",
  grey: "bg-field text-ink",
  white: "bg-paper text-ink ring-1 ring-edge ring-inset",
  ink: "bg-ink text-paper",
};
export function Tag({ tone = "grey", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex w-fit items-center rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone], className)}>{children}</span>;
}

const NOTICE: Record<string, string> = {
  info: "bg-blue-wash border-blue",
  warning: "bg-gold-wash border-gold",
  problem: "bg-red-wash border-red",
  done: "bg-blue-wash border-blue",
};
export function Notice({ kind = "info", title, children, action, className, live }: { kind?: keyof typeof NOTICE; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; live?: boolean }) {
  return (
    <div className={cx("border-t-3 px-4 py-3 text-sm", NOTICE[kind], className)} role={live ? (kind === "problem" ? "alert" : "status") : undefined}>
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
        <p id={`${id}-error`} className="text-sm font-semibold text-red-ink">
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
    <div className="grid justify-items-start gap-3 border-2 border-dashed border-line px-5 py-8 sm:px-8">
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
        <h1 className="text-2xl sm:text-3xl">{children}</h1>
        {lead && <p className="mt-1 text-muted">{lead}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-head text-xl font-extrabold tracking-tight", className)}>
      <Mark className="h-9 w-auto shrink-0" />
      Fairest
    </span>
  );
}
