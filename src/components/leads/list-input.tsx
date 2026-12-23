"use client";
import { useState } from "react";
import { buildList, listSize, rowsFromText, type ListRow } from "@/engine/lists";
import type { MatchList } from "@/engine/types";
import { guessMapping } from "@/engine/columns";
import { Button } from "../ui";
import { FileDrop, type Table } from "./file-import";

function rowsFromTable(t: Table): ListRow[] {
  const mapping = guessMapping(t.headers, t.rows);
  const at = (f: string) => mapping.findIndex((m) => m === f);
  const [company, domain, email] = [at("company"), at("domain"), at("email")];
  if (company < 0 && domain < 0 && email < 0) return rowsFromText([t.headers, ...t.rows].map((r) => r.join("\t")).join("\n"));
  return t.rows.map((r) => ({ company: r[company], domain: r[domain], email: r[email] }));
}

/** Reads a list of companies, websites or addresses from a file or from pasted text. */
export function ListInput({ label, name, value, onChange, placeholder }: { label: string; name: string; value: MatchList | null; onChange: (l: MatchList | null) => void; placeholder: string }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState("");
  if (value && file)
    return (
      <p className="flex flex-wrap items-center gap-3">
        <span>
          <b>{file}</b>: {describe(value)}
        </span>
        <Button look="quiet" size="sm" onClick={() => (setFile(""), setText(""), onChange(null))}>
          Remove
        </Button>
      </p>
    );
  return (
    <div className="grid gap-2">
      <textarea
        aria-label={label}
        rows={3}
        className="field"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const list = buildList(name, rowsFromText(e.target.value));
          onChange(listSize(list) ? list : null);
        }}
      />
      {value ? (
        <p className="text-sm text-muted">{describe(value)}</p>
      ) : (
        <FileDrop
          compact
          label="Or choose a file"
          hint="CSV or Excel with a company, website or email column."
          onTable={(t) => {
            const list = buildList(name, rowsFromTable(t));
            if (!listSize(list)) return;
            setFile(t.fileName);
            onChange(list);
          }}
        />
      )}
    </div>
  );
}
const count = (n: number, one: string, many: string) => (n ? `${n.toLocaleString("en-US")} ${n === 1 ? one : many}` : "");
export const describe = (l: MatchList) => [count(l.companies.size, "company", "companies"), count(l.domains.size, "website", "websites"), count(l.emails.size, "address", "addresses")].filter(Boolean).join(", ");
