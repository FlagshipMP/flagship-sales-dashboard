import { shortDateTime } from "@/lib/format";
import type { Change } from "@/lib/data/history";

/** A list of changes from the audit trail: who, when, what, old → new. */
export function ChangeList({ changes, empty }: { changes: Change[]; empty: string }) {
  if (!changes.length) return <p className="text-sm text-zinc-400">{empty}</p>;
  return (
    <ul className="divide-y divide-zinc-100">
      {changes.map((c) => (
        <li key={c.id} className="py-1.5 text-xs">
          <span className="font-medium text-zinc-900">{c.field}</span>
          <span className="block text-zinc-600">
            {c.oldValue !== null && <><Value v={c.oldValue} /> → </>}
            {c.newValue === null ? <span className="text-zinc-400">cleared</span> : <Value v={c.newValue} />}
          </span>
          <span className="block text-zinc-500">{c.who} · {shortDateTime(c.at)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Links are long: show the address shortened, linked in full. */
function Value({ v }: { v: string }) {
  if (/^https:\/\//.test(v)) {
    const short = v.replace(/^https:\/\/(www\.)?/, "");
    return (
      <a href={v} target="_blank" rel="noreferrer" className="break-all underline decoration-zinc-300 underline-offset-2">
        {short.length > 48 ? `${short.slice(0, 47)}…` : short}
      </a>
    );
  }
  return <span className="break-words">{v}</span>;
}
