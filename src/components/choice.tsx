"use client";
import { cx } from "./ui";

/** One of a few, filled in like an oval on the ballot. */
export function Choice<T extends string | number | boolean>({ name, legend, value, set, options, disabled, error }: { name: string; legend: string; /** Null as long as nobody has chosen. */ value: T | null; set: (v: T) => void; options: { v: T; name: string; text?: string }[]; disabled?: boolean; error?: string }) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 font-semibold">{legend}{error && <span role="alert" className="block text-sm text-red-ink">{error}</span>}</legend>
      <div className="border-t border-line">
        {options.map((o) => (
          <label key={String(o.v)} className={cx("flex items-start gap-3.5 border-b border-line px-2 py-2.5", value === o.v ? "bg-blue-wash" : "hover:bg-field")}>
            <input type="radio" name={name} className="sr-only" checked={value === o.v} onChange={() => set(o.v)} />
            <span className="oval mt-1" aria-hidden="true" />
            <span>{o.name}{o.text && <span className="block text-sm text-muted">{o.text}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
