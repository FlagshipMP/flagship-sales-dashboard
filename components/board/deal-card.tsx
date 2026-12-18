import Link from "next/link";
import type { BoardCard } from "@/lib/data/board";
import { dealHref } from "@/lib/links";
import { TaskCheckbox } from "@/components/writes/task-checkbox";
import type { ChecklistItem } from "@/lib/rules/board";
import { moneyShort } from "@/lib/format";

const TZ = "America/Chicago";
const when = (d: Date) =>
  `${d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" })}, ${d
    .toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })
    .replace(" ", "")
    .toLowerCase()}`;
const shortDate = (d: Date) => d.toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function DealCard({ card }: { card: BoardCard }) {
  const { tasks } = card;
  const next = tasks.next;

  return (
    <article className="rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-600 shadow-sm">
      {card.returning && (
        <span className="mb-1.5 inline-block rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-medium text-violet-700">
          Returning client
        </span>
      )}
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-semibold leading-snug text-zinc-900">
          <Link href={dealHref(card.id)} className="hover:underline">{card.name}</Link>
        </h4>
        <span className="shrink-0 text-sm tabular-nums text-zinc-900">
          {card.amount === null ? <span className="text-zinc-400">No Amount</span> : moneyShort(card.amount)}
        </span>
      </div>
      {card.serviceType && <p className="mt-0.5">{card.serviceType}</p>}

      {(card.intro || card.introNeeded) && (
        <Meeting label="Intro call" at={card.intro} missing={card.introNeeded} />
      )}
      {(card.presentation || card.presentationNeeded) && (
        <Meeting label="Presentation" at={card.presentation} missing={card.presentationNeeded} />
      )}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {card.stageDays !== null && (
          <Flag tone={card.overLimit ? "amber" : "plain"}
            title={card.limitDays ? `Stage limit is ${card.limitDays} days` : "No stage limit"}>
            {card.overLimit && "⏱ "}
            {card.overLimit && card.limitDays !== null && card.stageDays <= card.limitDays ? "over " : ""}
            {plural(card.stageDays, "day")} in stage
            {card.overLimit && ` (limit ${card.limitDays})`}
          </Flag>
        )}
        {card.staleAfterDays !== null && (
          <Flag tone={card.stale ? "red" : "plain"} title={`Stale after ${card.staleAfterDays} days with no client reply`}>
            {card.stale && "● Stale: "}
            {card.clientDays === null
              ? "never heard from client"
              : `${card.stale && card.clientDays <= card.staleAfterDays ? "over " : ""}${plural(card.clientDays, "day")} since client`}
          </Flag>
        )}
      </div>
      {card.waitingOn && card.staleAfterDays !== null && (
        <p className="mt-1 text-[11px] text-zinc-500">
          {card.waitingOn === "client" ? "Waiting on client" : "Waiting on Flagship"}
          {card.outreachDays !== null && ` · we last reached out ${card.outreachDays === 0 ? "today" : `${plural(card.outreachDays, "day")} ago`}`}
        </p>
      )}

      <div className="mt-2 flex gap-1.5" aria-label="Documents">
        <Doc on={card.deck !== null} warn={card.deck === "other"}
          title={card.deck === "figma" ? "Figma deck linked" : card.deck === "other" ? "Deck link isn't a Figma link" : "No deck link"}>
          Deck
        </Doc>
        <Doc on={card.prepDoc} title={card.prepDoc ? "Proposal prep doc linked" : "No prep doc link"}>Prep doc</Doc>
        <Doc on={card.contract === "linked"} warn={card.contract === "found"}
          title={card.contract === "linked" ? "Contract linked" : card.contract === "found" ? "Found in PandaDoc, but the Contract link field is empty" : "No contract link"}>
          Contract
        </Doc>
      </div>

      {tasks.total > 0 && (
        <details className="group mt-2 border-t border-zinc-100 pt-2">
          <summary className="flex cursor-pointer list-none items-center justify-between text-zinc-700">
            <span>
              <span className="font-medium">{tasks.done} of {tasks.total}</span> tasks done
            </span>
            <span className="text-zinc-400 group-open:rotate-90" aria-hidden>›</span>
          </summary>
          <ol className="mt-1.5 space-y-1">
            {tasks.items.map((t) => t.notCreated ? (
              <li key={t.id} className="pl-5 text-zinc-400">
                <span className="block">{t.title}</span>
                <span className="block text-[11px] text-amber-700">Not created in HubSpot</span>
              </li>
            ) : t.scheduledFor ? (
              <li key={t.id} className="pl-5 text-zinc-400">
                <span className="block">{t.title}</span>
                <span className="block text-[11px]">Scheduled · HubSpot creates it {shortDate(t.scheduledFor)}</span>
              </li>
            ) : (
              <li key={t.id}>
                <TaskCheckbox dealId={card.id} taskId={t.id} done={t.done} title={t.title}>
                  <span className="task-title block">{t.title}</span>
                  <span className="block text-[11px] text-zinc-500">
                    <Owner name={t.ownerName} active={t.ownerActive} />
                    {!t.done && <Due item={t} />}
                  </span>
                </TaskCheckbox>
              </li>
            ))}
          </ol>
        </details>
      )}
      {next && (
        <p className="mt-1.5 text-[11px] leading-snug">
          <span className="text-zinc-500">Next: </span>
          <span className="text-zinc-800">{next.title}</span>
          <span className="block text-zinc-500">
            <Owner name={next.ownerName} active={next.ownerActive} />
            <Due item={next} />
          </span>
        </p>
      )}
    </article>
  );
}

function Due({ item }: { item: ChecklistItem }) {
  if (item.dueAt) {
    return (
      <span className={item.overdue ? "font-medium text-red-700" : ""}>
        {" · "}
        {item.overdue ? "overdue, was due " : "due "}
        {shortDate(item.dueAt)}
      </span>
    );
  }
  return item.waitingOn ? <span>{` · waiting on “${item.waitingOn}”`}</span> : null;
}

function Owner({ name, active }: { name: string; active: boolean }) {
  return active ? <>{name}</> : <span className="font-medium text-red-700">{name} (no longer here)</span>;
}

function Meeting({ label, at, missing }: { label: string; at: Date | null; missing: boolean }) {
  return (
    <p className="mt-1">
      <span className="text-zinc-500">{label}: </span>
      {missing ? <span className="font-medium text-amber-700">Not booked</span> : <span className="text-zinc-800">{when(at!)}</span>}
    </p>
  );
}

function Flag({ tone, title, children }: { tone: "plain" | "amber" | "red"; title: string; children: React.ReactNode }) {
  const styles = {
    plain: "bg-zinc-100 text-zinc-600",
    amber: "bg-amber-100 text-amber-900",
    red: "bg-red-100 text-red-800",
  }[tone];
  return (
    <span title={title} className={`rounded px-1.5 py-0.5 text-[11px] ${styles}`}>
      {children}
    </span>
  );
}

function Doc({ on, warn, title, children }: { on: boolean; warn?: boolean; title: string; children: React.ReactNode }) {
  const styles = warn
    ? "border-amber-300 bg-amber-50 text-amber-900"
    : on
      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
      : "border-dashed border-zinc-300 text-zinc-400";
  return (
    <span title={title} aria-label={title} className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${styles}`}>
      {on && !warn ? "✓ " : warn ? "! " : ""}
      {children}
    </span>
  );
}
