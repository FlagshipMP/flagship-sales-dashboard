"use client";

import { useState, useTransition } from "react";
import { logContact } from "@/app/actions/writes";
import { useReadOnly } from "./read-only";

const NOTE_MAX = 200;

/**
 * "Log contact": record that the client got in touch (a date and a one-line note),
 * for when the email didn't make it into HubSpot. Saved to HubSpot as a deal note,
 * and resets the deal's "days since client".
 */
export function LogContact({ dealId, today }: { dealId: string; today: string }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const readOnly = useReadOnly();

  if (readOnly) return null;

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setDone(null);
          }}
          className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:border-zinc-500"
        >
          Log contact
        </button>
        {done && <span className="text-xs text-emerald-700" role="status">{done}</span>}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await logContact(dealId, date, note);
          if (!result.ok) setError(result.error);
          else {
            setOpen(false);
            setNote("");
            setDate(today);
            setDone(result.warning ?? "Saved to HubSpot as a deal note.");
          }
        });
      }}
      className="w-full space-y-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs sm:w-96"
    >
      <p className="font-medium text-zinc-900">When did you last hear from the client?</p>
      <label className="block">
        <span className="text-zinc-500">Date</span>
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          disabled={pending}
          required
          className="mt-0.5 block rounded border border-zinc-300 bg-white px-2 py-1"
        />
      </label>
      <label className="block">
        <span className="text-zinc-500">One-line note</span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={NOTE_MAX}
          placeholder="e.g. Ava replied by text: reviewing the proposal Friday"
          disabled={pending}
          required
          autoFocus
          className="mt-0.5 block w-full rounded border border-zinc-300 bg-white px-2 py-1"
        />
      </label>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={pending} className="rounded bg-zinc-900 px-2.5 py-1 text-white disabled:opacity-60">
          {pending ? "Saving to HubSpot…" : "Save"}
        </button>
        <button type="button" disabled={pending} onClick={() => setOpen(false)} className="text-zinc-500 hover:text-zinc-900">
          Cancel
        </button>
      </div>
      {error && <p className="font-medium text-red-700" role="alert">{error}</p>}
    </form>
  );
}
