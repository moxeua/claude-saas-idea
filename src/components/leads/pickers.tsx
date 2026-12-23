"use client";
import { useId, useState } from "react";
import { cx } from "../ui";

/** Buttons that switch on and off. Nothing chosen means no limit. */
export function Toggles<T extends string>({ label, options, value, onChange }: { label: string; options: { key: T; label: string }[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.key);
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.key) : [...value, o.key])}
            className={cx("min-h-10 rounded border px-3 text-sm font-semibold transition-colors", on ? "border-ink bg-ink text-white" : "border-edge bg-white hover:border-ink")}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Search box with suggestions, chosen entries below it. */
export function SearchPicker({ label, placeholder, options, value, onChange, shortcuts }: { label: string; placeholder: string; options: { code: string; name: string }[]; value: string[]; onChange: (v: string[]) => void; shortcuts?: Record<string, string[]> }) {
  const id = useId();
  const [text, setText] = useState("");
  const names = new Map(options.map((o) => [o.code, o.name]));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = text.trim().toLowerCase();
  // Short lists can be browsed. Long ones wait for the first letter.
  const matches = !q && options.length <= 40 ? options.filter((o) => !value.includes(o.code)) : q ? options.filter((o) => !value.includes(o.code) && (o.name.toLowerCase().includes(q) || o.code.toLowerCase().endsWith(q))).sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q))).slice(0, 8) : [];
  const add = (code: string) => {
    onChange([...new Set([...value, code])]);
    setText("");
    setActive(0);
  };
  return (
    <div className="grid gap-2">
      <div className="relative">
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={open && matches.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && matches[active] ? `${id}-${matches[active].code}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          className="field"
          placeholder={placeholder}
          value={text}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              const next = Math.max(0, Math.min(matches.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
              setActive(next);
              document.getElementById(`${id}-${matches[next]?.code}`)?.scrollIntoView({ block: "nearest" });
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (matches[active]) add(matches[active].code);
            } else if (e.key === "Escape") setOpen(false);
            else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
          }}
        />
        <ul id={`${id}-list`} role="listbox" aria-label={label} hidden={!open || !matches.length} className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto border border-ink bg-white shadow-lift">
          {matches.map((m, i) => (
            <li key={m.code} id={`${id}-${m.code}`} role="option" aria-selected={i === active} className={cx("cursor-pointer px-3 py-2", i === active && "bg-action-wash")} onMouseEnter={() => setActive(i)} onMouseDown={(e) => (e.preventDefault(), add(m.code))}>
              {m.name}
            </li>
          ))}
        </ul>
      </div>
      {shortcuts && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-muted">Add a region:</span>
          {Object.entries(shortcuts).map(([name, codes]) => (
            <button key={name} type="button" className="link min-h-7" onClick={() => onChange([...new Set([...value, ...codes])])}>
              {name}
            </button>
          ))}
        </div>
      )}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`${label}, chosen`}>
          {value.map((code) => (
            <li key={code}>
              <button type="button" onClick={() => onChange(value.filter((v) => v !== code))} className="inline-flex min-h-8 items-center gap-1.5 rounded border border-line bg-desk px-2 text-sm hover:border-ink" aria-label={`Remove ${names.get(code) ?? code}`}>
                {names.get(code) ?? code}
                <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden="true">
                  <path d="m1.500 1.500 7 7m0-7-7 7" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </button>
            </li>
          ))}
          {value.length > 3 && (
            <li>
              <button type="button" className="link min-h-8 px-1 text-sm" onClick={() => onChange([])}>
                Remove all
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/** One entry per line, so a list can be pasted from the client's document. */
export function LinesInput({ id, label, placeholder, value, onChange, rows = 3 }: { id: string; label?: string; placeholder?: string; value: string[]; onChange: (v: string[]) => void; rows?: number }) {
  const [text, setText] = useState(value.join("\n"));
  return (
    <textarea
      id={id}
      aria-label={label}
      rows={rows}
      className="field"
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange([...new Set(e.target.value.split(/[\n;]+/).map((l) => l.replace(/^[\s•*\-–]+/, "").trim()).filter(Boolean).map((l) => l.slice(0, 120)))].slice(0, 200));
      }}
    />
  );
}

export function NumberInput({ id, label, value, onChange, min = 1, placeholder, className }: { id?: string; label?: string; value: number | null; onChange: (v: number | null) => void; min?: number; placeholder?: string; className?: string }) {
  const [text, setText] = useState(value === null ? "" : String(value));
  return (
    <input
      id={id}
      aria-label={label}
      inputMode="numeric"
      className={cx("field", className)}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, "").slice(0, 8);
        setText(digits);
        onChange(digits && Number(digits) >= min ? Number(digits) : null);
      }}
    />
  );
}

export function Check({ checked, onChange, children, hint }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <label className="flex min-h-8 cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5 shrink-0 accent-action" />
      <span>
        {children}
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}
