import type { BoardData } from "@/lib/data/board";
import Link from "next/link";
import { moneyShort } from "@/lib/format";
import { dealHref } from "@/lib/links";
import { DEFINITIONS } from "@/lib/rules/definitions";
import { DealCard } from "./deal-card";
import { LiveStatus } from "./live-status";

export function PipelineBoard({ board }: { board: BoardData }) {
  return (
    <section aria-labelledby="board-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="board-heading" className="text-sm font-semibold text-zinc-900">New Business pipeline</h2>
        <LiveStatus />
      </div>
      <p className="text-[11px] text-zinc-500">
        Days in stage: {DEFINITIONS.daysInCurrentStage} Stale (red): no client reply for longer than the stage allows.
      </p>

      {/* The open stages share the width (each at least 11rem); the closed columns stay narrow. */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {board.columns.map((col) => (
          <div key={col.key} className="flex min-w-44 flex-1 basis-0 flex-col rounded-lg bg-zinc-100 p-2">
            <h3 className="flex items-baseline justify-between px-1 pb-2 text-xs font-semibold text-zinc-700">
              <span>
                {col.label} <span className="font-normal text-zinc-500">· {col.cards.length}</span>
              </span>
              <span className="font-normal tabular-nums text-zinc-500">{moneyShort(col.total)}</span>
            </h3>
            <div className="space-y-2">
              {col.cards.length === 0 && <p className="px-1 py-4 text-center text-xs text-zinc-400">No deals</p>}
              {col.cards.map((card) => (
                <DealCard key={card.id} card={card} />
              ))}
            </div>
          </div>
        ))}

        {board.closed.map((col) => (
          <details key={col.key} className="group w-12 shrink-0 rounded-lg bg-zinc-100 p-2 open:w-56">
            <summary className="cursor-pointer list-none text-xs font-semibold text-zinc-700">
              <span className="block group-open:hidden [writing-mode:vertical-rl]">
                {col.label} · {board.monthLabel} · {col.deals.length} · {moneyShort(col.total)}
              </span>
              <span className="hidden group-open:block">
                {col.label}, {board.monthLabel}
                <span className="block font-normal text-zinc-500">
                  {col.deals.length} {col.deals.length === 1 ? "deal" : "deals"} · {moneyShort(col.total)}
                </span>
              </span>
            </summary>
            <ul className="mt-2 space-y-1.5">
              {col.deals.length === 0 && <li className="text-xs text-zinc-400">None yet this month</li>}
              {col.deals.map((d) => (
                <li key={d.id} className="rounded border border-zinc-200 bg-white px-2 py-1.5 text-xs">
                  <Link href={dealHref(d.id)} className="block font-medium text-zinc-900 hover:underline">{d.name}</Link>
                  <span className="tabular-nums text-zinc-500">{d.amount === null ? "No Amount" : moneyShort(d.amount)}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}
