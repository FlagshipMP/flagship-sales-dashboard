"use client";

import { useState, useTransition } from "react";
import { saveDealLink } from "@/app/actions/writes";
import type { LinkField as Field } from "@/lib/hubspot/writer";
import { useReadOnly } from "./read-only";

/** One of the deal's links, with Edit / Save. An empty box clears the link. */
export function LinkField({
  dealId, field, label, url, note, warn, suggestion,
}: {
  dealId: string;
  field: Field;
  label: string;
  url: string | null;
  note?: string;
  warn?: boolean;
  /** A link found elsewhere (e.g. the contract in PandaDoc) that can be saved with one click. */
  suggestion?: string;
}) {
  const readOnly = useReadOnly();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(url ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const save = (text: string) => {
    setError(null);
    setWarning(null);
    startTransition(async () => {
      const result = await saveDealLink(dealId, field, text);
      if (!result.ok) setError(result.error);
      else {
        setEditing(false);
        if (result.warning) setWarning(result.warning);
      }
    });
  };

  return (
    <li className="py-2 text-sm">
      <span className="block text-[11px] text-zinc-500">{label}</span>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(value);
          }}
          className="mt-1 space-y-1"
        >
          <input
            type="url"
            inputMode="url"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://…"
            aria-label={label}
            autoFocus
            disabled={pending}
            className="w-full rounded border border-zinc-300 px-2 py-1 text-xs focus:border-zinc-900 focus:outline-none"
          />
          <div className="flex items-center gap-2 text-xs">
            <button type="submit" disabled={pending} className="rounded bg-zinc-900 px-2 py-0.5 text-white disabled:opacity-60">
              {pending ? "Saving to HubSpot…" : "Save"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setEditing(false);
                setValue(url ?? "");
                setError(null);
              }}
              className="text-zinc-500 hover:text-zinc-900"
            >
              Cancel
            </button>
            {url && <span className="text-[11px] text-zinc-400">Empty the box to remove the link.</span>}
          </div>
        </form>
      ) : (
        <span className="flex flex-wrap items-baseline gap-x-3">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="text-zinc-900 underline decoration-zinc-300 underline-offset-2 hover:decoration-zinc-900">
              Open ↗
            </a>
          ) : (
            <span className="text-zinc-400">No link</span>
          )}
          {!readOnly && <button
            type="button"
            onClick={() => {
              setValue(url ?? "");
              setEditing(true);
            }}
            className="text-xs text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline"
          >
            {url ? "Edit" : "Add link"}
          </button>}
          {!readOnly && !url && suggestion && (
            <button
              type="button"
              disabled={pending}
              onClick={() => save(suggestion)}
              className="text-xs font-medium text-amber-800 underline underline-offset-2 disabled:opacity-60"
            >
              {pending ? "Saving to HubSpot…" : "Save the PandaDoc link"}
            </button>
          )}
        </span>
      )}
      {note && !editing && <span className={`block text-xs ${warn ? "text-amber-700" : "text-zinc-500"}`}>{note}</span>}
      {error && <span className="block text-xs font-medium text-red-700" role="alert">{error}</span>}
      {warning && <span className="block text-xs text-amber-700" role="status">{warning}</span>}
    </li>
  );
}
