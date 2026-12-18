import Link from "next/link";
import type { ReactNode } from "react";
import { TaskCheckbox } from "@/components/writes/task-checkbox";
import type { ActionData } from "@/lib/data/actions";
import { shortDate, shortDateTime } from "@/lib/format";
import { dealHref } from "@/lib/links";
import { type ActionTask, PEOPLE_ORDER, todoGroups } from "@/lib/rules/actions";
import { wholeDays } from "@/lib/rules/board";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The Actions page: a to-do list for one person (grouped by when it's due),
 * or one list per person side by side for everyone. Stale deals and SOP gaps
 * sit alongside. Tasks can be ticked off right here.
 */
export function TodoLists({ data, today, person }: { data: ActionData; today: Date; person: string }) {
  const people = [...data.people].sort((a, b) => rank(a.slug) - rank(b.slug));
  const mine = (t: ActionTask) => person === "all" || t.ownerSlug === person;
  const tasks = data.tasks.filter(mine);
  const stale = data.stale.filter((d) => person === "all" || d.flagTo.includes(person));
  const gaps = data.gaps.filter((d) => person === "all" || d.ownerSlug === person);
  const nameOf = (slug: string) => data.people.find((p) => p.slug === slug)?.name ?? slug;
  const all = todoGroups(tasks, today);
  const unowned = data.tasks.filter((t) => !data.people.some((p) => p.slug === t.ownerSlug));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Count label="Overdue" value={all.overdue.length} tone={all.overdue.length ? "red" : undefined} />
        <Count label="Due today" value={all.today.length} />
        <Count label="Next 7 days" value={all.week.length} />
        <Count label="Stale deals" value={stale.length} tone={stale.length ? "red" : undefined} />
        <Count label="Deals with gaps" value={gaps.length} tone={gaps.length ? "amber" : undefined} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {person === "all" ? (
          <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {people.map((p) => (
              <Card key={p.slug} title={p.name} aside={plural(data.tasks.filter((t) => t.ownerSlug === p.slug).length, "open task")}>
                <Grouped tasks={data.tasks.filter((t) => t.ownerSlug === p.slug)} today={today} showOwner={false} compact />
              </Card>
            ))}
            {unowned.length > 0 && (
              <Card title="No active owner" aside={plural(unowned.length, "open task")}>
                <Grouped tasks={unowned} today={today} showOwner compact />
              </Card>
            )}
          </div>
        ) : (
          <Card title={`${nameOf(person)}’s to-do list`} aside={plural(tasks.length, "open task")}>
            <Grouped tasks={tasks} today={today} showOwner={false} />
          </Card>
        )}

        <div className="space-y-4">
          <Card title="Stale deals" aside={String(stale.length)}>
            {stale.length === 0 ? (
              <Empty>{person === "all" ? "No stale deals." : `No stale deals flagged to ${nameOf(person)}.`}</Empty>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {stale.map((d) => (
                  <li key={d.id} className="py-2 text-sm">
                    <Link href={dealHref(d.id)} className="font-medium text-zinc-900 hover:underline">{d.name}</Link>
                    <span className="text-zinc-500"> · {d.stageLabel}</span>
                    <span className="block text-xs text-red-700">
                      {d.days === null ? "Never heard from the client" : `${plural(d.days, "day")} since the client`}
                      <span className="text-zinc-500"> · stale after {d.staleAfterDays}</span>
                    </span>
                    <span className="block text-xs text-zinc-500">
                      {d.waitingOn && `Waiting on ${d.waitingOn === "client" ? "the client" : "Flagship"} · `}
                      Flag to {d.flagTo.map(nameOf).join(" and ") || "no one"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Gaps" aside={String(gaps.length)}>
            <p className="mb-2 text-xs text-zinc-500">Deals missing something the SOP requires. Later stages first.</p>
            {gaps.length === 0 ? (
              <Empty>{person === "all" ? "No gaps." : `No gaps on ${nameOf(person)}’s deals.`}</Empty>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {gaps.map((d) => (
                  <li key={d.id} className="py-2 text-sm">
                    <Link href={dealHref(d.id)} className="font-medium text-zinc-900 hover:underline">{d.name}</Link>
                    <span className="text-zinc-500"> · {d.stageLabel}</span>
                    <ul className="mt-0.5 list-disc pl-4 text-xs text-zinc-600">
                      {d.gaps.map((g) => <li key={g}>{g}</li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

const rank = (slug: string) => (PEOPLE_ORDER.indexOf(slug) === -1 ? 99 : PEOPLE_ORDER.indexOf(slug));

function Grouped({ tasks, today, showOwner, compact }: { tasks: ActionTask[]; today: Date; showOwner: boolean; compact?: boolean }) {
  if (!tasks.length) return <Empty>Nothing open. All caught up.</Empty>;
  const g = todoGroups(tasks, today);
  const sections: { label: string; list: ActionTask[]; tone?: "red" }[] = [
    { label: "Overdue", list: g.overdue, tone: "red" },
    { label: "Today", list: g.today },
    { label: "Next 7 days", list: g.week },
    { label: "Later", list: g.later },
    { label: "No due date yet", list: g.noDate },
  ];
  return (
    <div className="space-y-4">
      {sections.filter((s) => s.list.length).map((s) => (
        <section key={s.label}>
          <h3 className={`mb-1 text-[11px] font-semibold tracking-wide uppercase ${s.tone === "red" ? "text-red-700" : "text-zinc-500"}`}>
            {s.label} <span className="font-normal">· {s.list.length}</span>
          </h3>
          <ul className="divide-y divide-zinc-100">
            {s.list.map((t) => (
              <li key={t.id} className={compact ? "py-1.5" : "py-2"}>
                <TaskCheckbox dealId={t.dealId} taskId={t.id} done={false} title={t.title}>
                  <span className={`task-title block text-zinc-900 ${compact ? "text-xs" : "text-sm"}`}>{t.title}</span>
                  <span className="block text-xs text-zinc-500">
                    <Link href={dealHref(t.dealId)} className="hover:underline">{t.dealName}</Link>
                    {showOwner && <> · {t.ownerSlug ? t.ownerName : <span className="text-red-700">{t.ownerName} (no longer here)</span>}</>}
                    {" · "}
                    <When task={t} today={today} />
                  </span>
                </TaskCheckbox>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function When({ task, today }: { task: ActionTask; today: Date }) {
  if (!task.dueAt) return <span>{task.waitingOn ? `waiting on “${task.waitingOn}”` : "no due date"}</span>;
  if (task.dueAt < today) {
    const days = wholeDays(task.dueAt, today);
    return <span className="font-medium text-red-700">{days === 0 ? "due earlier today" : `${plural(days, "day")} overdue`}</span>;
  }
  return <span>due {task.dueAt.getTime() - today.getTime() < 7 * 864e5 ? shortDateTime(task.dueAt) : shortDate(task.dueAt)}</span>;
}

function Card({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm shadow-zinc-200/50">
      <h2 className="mb-3 flex items-baseline justify-between text-sm font-semibold text-zinc-900">
        {title}
        {aside && <span className="text-xs font-normal text-zinc-500">{aside}</span>}
      </h2>
      {children}
    </section>
  );
}

function Count({ label, value, tone }: { label: string; value: number; tone?: "red" | "amber" }) {
  const color = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : "text-zinc-900";
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm shadow-zinc-200/50">
      <p className={`text-3xl font-semibold tabular-nums ${color}`}>{value}</p>
      <p className="text-xs text-zinc-500">{label}</p>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-zinc-400">{children}</p>;
}
