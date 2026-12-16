import Link from "next/link";
import type { ActionData } from "@/lib/data/actions";
import { shortDate, shortDateTime } from "@/lib/format";
import { dealHref } from "@/lib/links";
import { byPerson, nextUp, overdueCounts, overdueTasks, type ActionTask } from "@/lib/rules/actions";

export type ActionView = "overdue" | "next" | "people" | "gaps";
export const ACTION_VIEWS: ActionView[] = ["overdue", "next", "people", "gaps"];

type Props = {
  data: ActionData;
  today: Date;
  /** A team member's slug, or "all". */
  person: string;
  /** The signed-in user's slug, to mark "you" in the filter. */
  me: string;
  view: ActionView;
  /** Other query parameters on the page to keep (e.g. the revenue toggle). */
  keep: Record<string, string>;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The action bar: stale deals at the top, then four views of the open work.
 * Filtering and switching views are plain links, so the page stays drawn on the server.
 */
export function ActionBar({ data, today, person, me, view, keep }: Props) {
  const href = (change: { person?: string; view?: ActionView }) => {
    const q = new URLSearchParams({ ...keep, person: change.person ?? person, view: change.view ?? view });
    return `/?${q.toString()}#actions`;
  };

  const mine = (t: ActionTask) => person === "all" || t.ownerSlug === person;
  const tasks = data.tasks.filter(mine);
  const people = person === "all" ? data.people : data.people.filter((p) => p.slug === person);
  const stale = data.stale.filter((d) => person === "all" || d.flagTo.includes(person));
  const gaps = data.gaps.filter((d) => person === "all" || d.ownerSlug === person);

  const overdue = overdueTasks(tasks, today);
  const next = nextUp(tasks, today, people);
  const nextCount = next.groups.reduce((n, g) => n + g.tasks.length, 0);
  const nameOf = (slug: string) => data.people.find((p) => p.slug === slug)?.name ?? slug;

  const tabs: { key: ActionView; label: string; count?: number }[] = [
    { key: "overdue", label: "Overdue", count: overdue.length },
    { key: "next", label: "Next up", count: nextCount },
    { key: "people", label: "By person" },
    { key: "gaps", label: "Gaps", count: gaps.length },
  ];

  return (
    <section id="actions" aria-labelledby="actions-heading" className="space-y-3 rounded-lg border border-zinc-200 bg-white p-3">
      <h2 id="actions-heading" className="text-sm font-semibold text-zinc-900">What needs doing</h2>

      <nav aria-label="Show work for" className="flex flex-wrap gap-1 text-xs">
        {[{ slug: "all", name: "Everyone" }, ...data.people].map((p) => (
          <Link
            key={p.slug}
            href={href({ person: p.slug })}
            aria-current={p.slug === person ? "true" : undefined}
            className={`rounded-full border px-2.5 py-1 ${
              p.slug === person ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 text-zinc-600 hover:border-zinc-400"
            }`}
          >
            {p.name}
            {p.slug === me && " (you)"}
          </Link>
        ))}
      </nav>

      {/* Stale deals sit at the top of the bar */}
      <div className="rounded-md border border-red-200 bg-red-50/60 p-2">
        <h3 className="text-xs font-semibold text-red-800">
          ● Stale deals · {stale.length}
        </h3>
        {stale.length === 0 ? (
          <p className="mt-1 text-xs text-zinc-500">
            {person === "all" ? "No stale deals." : `No stale deals flagged to ${nameOf(person)}.`}
          </p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {stale.map((d) => (
              <li key={d.id} className="text-xs text-zinc-700">
                <Link href={dealHref(d.id)} className="font-medium text-zinc-900 hover:underline">{d.name}</Link>
                <span className="text-zinc-500"> · {d.stageLabel}</span>
                <span className="block text-[11px] text-zinc-600">
                  {d.days === null ? "Never heard from the client" : `${d.days <= d.staleAfterDays ? "Over " : ""}${plural(d.days, "day")} since the client`}
                  {" "}(stale after {d.staleAfterDays})
                  {d.waitingOn && ` · waiting on ${d.waitingOn === "client" ? "client" : "Flagship"}`}
                  {" · flag to "}
                  {d.flagTo.map(nameOf).join(" and ") || "no one"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <nav aria-label="Views" className="flex gap-1 border-b border-zinc-200 text-xs">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={href({ view: t.key })}
            aria-current={t.key === view ? "page" : undefined}
            className={`-mb-px border-b-2 px-2 py-1.5 ${
              t.key === view ? "border-zinc-900 font-semibold text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1 tabular-nums text-zinc-400">{t.count}</span>}
          </Link>
        ))}
      </nav>

      {view === "overdue" && (
        <div className="space-y-2">
          <p className="flex flex-wrap gap-x-3 text-[11px] text-zinc-500">
            {overdueCounts(data.tasks, today, data.people).map((p) => (
              <Link key={p.slug} href={href({ person: p.slug })} className="hover:underline">
                {p.name} <span className={`tabular-nums ${p.count ? "font-semibold text-red-700" : ""}`}>{p.count}</span>
              </Link>
            ))}
          </p>
          <TaskList
            tasks={overdue}
            empty={person === "all" ? "Nothing overdue." : `Nothing overdue for ${nameOf(person)}.`}
            showOwner={person === "all"}
            detail={(t) => (
              <span className="font-medium text-red-700">
                {t.daysOverdue === 0 ? "due earlier today" : `${plural(t.daysOverdue, "day")} overdue`}
              </span>
            )}
          />
        </div>
      )}

      {view === "next" && (
        <div className="space-y-3">
          <p className="text-[11px] text-zinc-500">
            Due from now through {shortDate(new Date(next.end.getTime() - 1))} (3 business days). Fady first: other tasks wait on his approvals and calls.
          </p>
          {next.groups.map((g) => (
            <div key={g.slug || "none"}>
              <h3 className="text-xs font-semibold text-zinc-800">
                {g.name} <span className="font-normal text-zinc-400">· {g.tasks.length}</span>
              </h3>
              <TaskList tasks={g.tasks} empty="Nothing due." showOwner={!g.slug} detail={(t) => <span>due {shortDateTime(t.dueAt!)}</span>} />
            </div>
          ))}
        </div>
      )}

      {view === "people" && (
        <div className="space-y-3">
          {byPerson(tasks, today, people).map((col) => (
            <div key={col.slug}>
              <h3 className="text-xs font-semibold text-zinc-800">
                {col.name} <span className="font-normal text-zinc-400">· {plural(col.tasks.length, "open task")}</span>
              </h3>
              <TaskList tasks={col.tasks} empty="No open tasks." showOwner={false} detail={(t) => <Due task={t} today={today} />} />
            </div>
          ))}
          <p className="text-[11px] text-zinc-400">Project managers get a column in phase 2.</p>
        </div>
      )}

      {view === "gaps" && (
        <div className="space-y-2">
          <p className="text-[11px] text-zinc-500">Deals missing something the SOP requires. Later stages first.</p>
          {gaps.length === 0 && (
            <p className="text-xs text-zinc-500">{person === "all" ? "No gaps." : `No gaps on ${nameOf(person)}’s deals.`}</p>
          )}
          <ul className="space-y-2">
            {gaps.map((d) => (
              <li key={d.id} className="rounded border border-zinc-200 p-2 text-xs">
                <Link href={dealHref(d.id)} className="font-medium text-zinc-900 hover:underline">{d.name}</Link>
                <span className="text-zinc-500"> · {d.stageLabel}</span>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-zinc-700">
                  {d.gaps.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function TaskList<T extends ActionTask>({
  tasks, empty, detail, showOwner = true,
}: {
  tasks: T[];
  empty: string;
  detail: (t: T) => React.ReactNode;
  showOwner?: boolean;
}) {
  if (tasks.length === 0) return <p className="mt-1 text-xs text-zinc-400">{empty}</p>;
  return (
    <ul className="mt-1 divide-y divide-zinc-100">
      {tasks.map((t) => (
        <li key={t.id} className="py-1.5 text-xs">
          <span className="block text-zinc-900">{t.title}</span>
          <span className="block text-[11px] text-zinc-500">
            <Link href={dealHref(t.dealId)} className="hover:underline">{t.dealName}</Link>
            {showOwner && (
              <>
                {" · "}
                {t.ownerSlug ? t.ownerName : <span className="text-red-700">{t.ownerName} (no longer here)</span>}
              </>
            )}
            {" · "}
            {detail(t)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Due({ task, today }: { task: ActionTask; today: Date }) {
  if (!task.dueAt) return <span>{task.waitingOn ? `waiting on “${task.waitingOn}”` : "no due date"}</span>;
  if (task.dueAt < today) return <span className="font-medium text-red-700">overdue, was due {shortDate(task.dueAt)}</span>;
  return <span>due {shortDateTime(task.dueAt)}</span>;
}

