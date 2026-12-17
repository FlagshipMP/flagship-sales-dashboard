"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setTaskDone } from "@/app/actions/writes";
import { useReadOnly } from "./read-only";

/**
 * A task's checkbox. Ticks straight away, shows "Saving…" while HubSpot confirms,
 * and un-ticks with the reason if the save fails.
 */
export function TaskCheckbox({
  dealId, taskId, done, title, children, className = "",
}: {
  dealId: string;
  taskId: string;
  done: boolean;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const readOnly = useReadOnly();
  const [shown, setShown] = useOptimistic(done);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const toggle = () => {
    const next = !shown;
    setError(null);
    setWarning(null);
    startTransition(async () => {
      setShown(next);
      const result = await setTaskDone(dealId, taskId, next);
      if (!result.ok) setError(result.error);
      else if (result.warning) setWarning(result.warning);
    });
  };

  return (
    <div className={`flex gap-1.5 ${className}`}>
      <input
        type="checkbox"
        checked={shown}
        onChange={toggle}
        disabled={pending || readOnly}
        className={`mt-0.5 shrink-0 ${readOnly ? "cursor-default" : "cursor-pointer disabled:cursor-wait"}`}
        aria-label={readOnly ? `${title}: ${shown ? "done" : "open"}` : `${title}: ${shown ? "done" : "open"}. ${shown ? "Untick to reopen" : "Tick to mark done"}`}
      />
      <div className={`min-w-0 flex-1 ${shown ? "[&>.task-title]:text-zinc-400 [&>.task-title]:line-through" : ""}`}>
        {children}
        {pending && <span className="block text-[11px] text-zinc-500" role="status">Saving to HubSpot…</span>}
        {error && <span className="block text-[11px] font-medium text-red-700" role="alert">{error}</span>}
        {warning && <span className="block text-[11px] text-amber-700" role="status">{warning}</span>}
      </div>
    </div>
  );
}
