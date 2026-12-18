import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { LinkField } from "@/components/writes/link-field";
import { LogContact } from "@/components/writes/log-contact";
import { TaskCheckbox } from "@/components/writes/task-checkbox";
import { ReadOnly } from "@/components/writes/read-only";
import { RefreshFromHubSpot } from "@/components/deal/refresh-from-hubspot";
import { getCurrentMember } from "@/lib/auth";
import { getSettings } from "@/lib/data/dashboard";
import { getDeal, type DealDetail, type DealTask } from "@/lib/data/deal";
import { getDealHistory } from "@/lib/data/history";
import { ChangeList } from "@/components/history/change-list";
import { money, shortDate, shortDateTime } from "@/lib/format";
import type { ChecklistItem } from "@/lib/rules/board";
import { centralDateString } from "@/lib/writes/validate";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ACTIVITY_LABEL: Record<string, string> = {
  intro_discovery_call: "Intro discovery call",
  proposal_presentation: "Proposal presentation",
  email: "Email",
  call: "Call",
  meeting: "Meeting",
  note: "Note",
};
const CONTRACT_STATUS: Record<string, string> = { draft: "Draft", sent: "Sent", viewed: "Viewed", completed: "Signed", other: "Other" };

/** Everything about one deal. Opened by clicking a card's name. */
export default async function DealPage({ params }: PageProps<"/deals/[id]">) {
  const { id } = await params;
  // The sign-in check, the settings and the deal are read at the same time.
  const settingsPromise = getSettings();
  const dealId = decodeURIComponent(id);
  const [member, settings, deal, history] = await Promise.all([
    getCurrentMember(),
    settingsPromise,
    getDeal(dealId, settingsPromise.then((s) => s.today)),
    getDealHistory(dealId),
  ]);
  const today = settings.today;
  if (!deal) notFound();

  // Opening in HubSpot needs the portal (account) number; sample deals aren't in HubSpot.
  const portal = process.env.HUBSPOT_PORTAL_ID;
  const hubspotUrl = portal && !deal.id.startsWith("sample-") ? `https://app.hubspot.com/contacts/${portal}/record/0-3/${deal.id}` : null;

  return (
    <ReadOnly value={member.role === "viewer"}>
    <main className="flex flex-1 flex-col bg-zinc-50">
      <SiteHeader member={member} usingSampleData={settings.usingSampleData} today={today} />

      <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-800 hover:underline">← Back to the dashboard</Link>
          {!deal.id.startsWith("sample-") && <RefreshFromHubSpot dealId={deal.id} syncedAt={deal.syncedAt} />}
        </div>

        <Header deal={deal} hubspotUrl={hubspotUrl} today={today} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-6">
            <NextStep deal={deal} today={today} />
            <Tasks deal={deal} today={today} />
            <Timeline deal={deal} />
          </div>
          <div className="space-y-6">
            <Documents deal={deal} />
            <Contacts deal={deal} />
            <Panel title="Changes made in the dashboard">
              <ChangeList changes={history} empty="Nothing changed from the dashboard yet." />
            </Panel>
          </div>
        </div>
      </div>
    </main>
    </ReadOnly>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-semibold text-zinc-900">{title}</h2>
      {children}
    </section>
  );
}

function Header({ deal, hubspotUrl, today }: { deal: DealDetail; hubspotUrl: string | null; today: Date }) {
  const facts: [string, React.ReactNode][] = [
    ["Stage", deal.pipeline === "nurture" ? "Nurture pipeline" : (deal.stage?.label ?? "Unknown")],
    ["Amount", deal.amount === null ? <span className="text-zinc-400">No Amount</span> : money(deal.amount)],
    ["Service type", deal.serviceType ?? <span className="text-zinc-400">None</span>],
    ["Lead source", deal.leadSource ?? <span className="font-medium text-red-700">Missing</span>],
    ["Client", deal.clientType === "returning" ? "Returning" : deal.clientType === "reactivated" ? "Reactivated (counts as returning)" : deal.clientType === "new" ? "New" : "Unknown"],
    ["Deal owner", deal.owner ?? <span className="text-zinc-400">No owner</span>],
    ["Created", shortDate(deal.createdAt)],
    [deal.stage?.isOpen === false ? "Close date" : "Expected close", deal.closeDate ? shortDate(deal.closeDate) : <span className="text-zinc-400">None</span>],
  ];
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-zinc-900">{deal.name}</h2>
          {deal.company && deal.company !== deal.name && <p className="text-sm text-zinc-500">{deal.company}</p>}
        </div>
        {hubspotUrl ? (
          <a href={hubspotUrl} target="_blank" rel="noreferrer" className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700">
            Open in HubSpot ↗
          </a>
        ) : (
          <span className="rounded-md border border-dashed border-zinc-300 px-3 py-1.5 text-xs text-zinc-400" title="Sample deals aren't in HubSpot">
            Open in HubSpot (once connected)
          </span>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] text-zinc-500">{label}</dt>
            <dd className="text-zinc-900">{value}</dd>
          </div>
        ))}
      </dl>

      {deal.stage?.isOpen && (
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {deal.stageDays !== null && (
            <span className={`rounded px-1.5 py-0.5 ${deal.overLimit ? "bg-amber-50 text-amber-800" : "bg-zinc-100 text-zinc-600"}`}>
              {deal.overLimit && "⏱ "}
              {deal.overLimit && deal.stage.limitDays !== null && deal.stageDays <= deal.stage.limitDays ? "over " : ""}
              {plural(deal.stageDays, "day")} in {deal.stage.label}
              {deal.stage.limitDays !== null && ` (limit ${deal.stage.limitDays})`}
            </span>
          )}
          {deal.stage.staleAfterDays !== null && (
            <span className={`rounded px-1.5 py-0.5 ${deal.stale ? "bg-red-50 text-red-700" : "bg-zinc-100 text-zinc-600"}`}>
              {deal.stale && "● Stale: "}
              {deal.clientDays === null
                ? "never heard from the client"
                : `${deal.stale && deal.clientDays <= deal.stage.staleAfterDays ? "over " : ""}${plural(deal.clientDays, "day")} since the client`}
              {` (stale after ${deal.stage.staleAfterDays})`}
            </span>
          )}
          {deal.waitingOn && (
            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-600">
              {deal.waitingOn === "client" ? "Waiting on client" : "Waiting on Flagship"}
              {deal.outreachDays !== null && ` · we last reached out ${deal.outreachDays === 0 ? "today" : `${plural(deal.outreachDays, "day")} ago`}`}
            </span>
          )}
        </div>
      )}

      <div className="mt-3">
        <LogContact dealId={deal.id} today={centralDateString(today)} />
      </div>
    </section>
  );
}

function NextStep({ deal, today }: { deal: DealDetail; today: Date }) {
  const next = deal.checklist.next;
  return (
    <Panel title="Next step">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-[11px] text-zinc-500">Next task</dt>
          <dd className="text-zinc-900">
            {next ? (
              <>
                {next.title}
                <span className="block text-xs text-zinc-500">
                  <Owner task={next} /> · <Due task={next} today={today} />
                </span>
              </>
            ) : (
              <span className="text-zinc-400">{deal.checklist.total ? "Every task in this stage is done." : "No stage tasks."}</span>
            )}
          </dd>
        </div>
        <Meeting label="Intro discovery call" at={deal.intro} today={today} />
        <Meeting label="Proposal presentation" at={deal.presentation} today={today} />
        <div className="sm:col-span-2">
          <dt className="text-[11px] text-zinc-500">Next scheduled activity in HubSpot</dt>
          <dd className="text-zinc-900">
            {deal.nextActivity ? (
              `${ACTIVITY_LABEL[deal.nextActivity.type] ?? deal.nextActivity.type}, ${shortDateTime(deal.nextActivity.at)}`
            ) : (
              <span className="text-zinc-400">Nothing scheduled</span>
            )}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}

function Meeting({ label, at, today }: { label: string; at: Date | null; today: Date }) {
  return (
    <div>
      <dt className="text-[11px] text-zinc-500">{label}</dt>
      <dd className="text-zinc-900">
        {at ? (
          <>
            {shortDateTime(at)} <span className="text-xs text-zinc-500">{at > today ? "(upcoming)" : "(held)"}</span>
          </>
        ) : (
          <span className="text-zinc-400">Not booked</span>
        )}
      </dd>
    </div>
  );
}

function Tasks({ deal, today }: { deal: DealDetail; today: Date }) {
  const { items, done, total } = deal.checklist;
  return (
    <Panel title={deal.stage ? `Tasks: ${deal.stage.label}` : "Tasks"}>
      {total === 0 ? (
        <p className="text-sm text-zinc-400">No SOP tasks for this stage.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-zinc-500">{done} of {total} done</p>
          <ul className="divide-y divide-zinc-100">
            {items.map((t) => t.notCreated ? (
              <li key={t.id} className="py-2 pl-6 text-sm text-zinc-400">
                <span className="block">{t.title}</span>
                <span className="block text-xs">
                  <span className="text-amber-700">Not created in HubSpot</span> · {t.ownerName}
                </span>
              </li>
            ) : t.scheduledFor ? (
              <li key={t.id} className="py-2 pl-6 text-sm text-zinc-400">
                <span className="block">{t.title}</span>
                <span className="block text-xs">
                  Scheduled · HubSpot creates it {shortDate(t.scheduledFor)} · {t.ownerName}
                </span>
              </li>
            ) : (
              <li key={t.id} className="py-2 text-sm">
                <TaskCheckbox dealId={deal.id} taskId={t.id} done={t.done} title={t.title} className="gap-2">
                  <span className="task-title block text-zinc-900">{t.title}</span>
                  <span className="block text-xs text-zinc-500">
                    <Owner task={t} />
                    {" · "}
                    {t.done ? <Completed task={t as DealTask & ChecklistItem} /> : <Due task={t} today={today} />}
                    {t.dueRule && <span className="text-zinc-400"> · SOP: {t.dueRule}</span>}
                  </span>
                </TaskCheckbox>
              </li>
            ))}
          </ul>
        </>
      )}

      {deal.earlierTasks.length > 0 && (
        <details className="mt-3 border-t border-zinc-100 pt-3">
          <summary className="cursor-pointer text-xs font-medium text-zinc-700">
            Earlier stages · {plural(deal.earlierTasks.length, "task")}
          </summary>
          <ul className="mt-2 space-y-1.5">
            {deal.earlierTasks.map((t) => (
              <li key={t.id} className="text-xs">
                <span className={t.done ? "text-zinc-700" : "font-medium text-red-700"}>
                  {t.done ? "✓ " : "Still open: "}
                  {t.title}
                </span>
                <span className="block text-zinc-500">
                  {t.stageLabel} · {t.done ? <Completed task={t} /> : <><Owner task={t} /> · <Due task={t} today={today} /></>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {deal.otherTasks.length > 0 && (
        <div className="mt-3 border-t border-zinc-100 pt-3">
          <h3 className="text-xs font-medium text-zinc-700">Other tasks</h3>
          <ul className="mt-1 space-y-1.5">
            {deal.otherTasks.map((t) => (
              <li key={t.id} className="text-xs">
                <TaskCheckbox dealId={deal.id} taskId={t.id} done={t.done} title={t.title}>
                  <span className="task-title block text-zinc-900">{t.title}</span>
                  <span className="block text-zinc-500">
                    <Owner task={t} /> · {t.done ? <Completed task={t} /> : <Due task={t} today={today} />}
                  </span>
                </TaskCheckbox>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function Owner({ task }: { task: { ownerName: string; ownerActive: boolean } }) {
  return task.ownerActive ? <>{task.ownerName}</> : <span className="text-red-700">{task.ownerName} (no longer here)</span>;
}

function Due({ task, today }: { task: { dueAt: Date | null } & Partial<Pick<ChecklistItem, "waitingOn">>; today: Date }) {
  if (!task.dueAt) return <>{task.waitingOn ? `waiting on “${task.waitingOn}”` : "no due date"}</>;
  if (task.dueAt < today) return <span className="font-medium text-red-700">overdue, was due {shortDate(task.dueAt)}</span>;
  return <>due {shortDateTime(task.dueAt)}</>;
}

function Completed({ task }: { task: DealTask }) {
  return (
    <>
      done{task.completedBy ? ` by ${task.completedBy}` : ""}
      {task.completedAt ? `, ${shortDate(task.completedAt)}` : ""}
    </>
  );
}

function Timeline({ deal }: { deal: DealDetail }) {
  return (
    <Panel title="Timeline">
      {deal.stageHistory.length > 0 && (
        <>
          <h3 className="text-xs font-medium text-zinc-700">Stage history</h3>
          <table className="mt-1 mb-4 w-full text-xs">
            <thead className="text-left text-[11px] text-zinc-500">
              <tr>
                <th className="py-1 font-normal">Stage</th>
                <th className="py-1 font-normal">Entered</th>
                <th className="py-1 text-right font-normal">Days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {deal.stageHistory.map((h) => (
                <tr key={`${h.stage}-${h.enteredAt.toISOString()}`}>
                  <td className="py-1 text-zinc-900">
                    {h.label}
                    {!h.exitedAt && <span className="text-zinc-400"> (now)</span>}
                  </td>
                  <td className="py-1 text-zinc-600">{shortDate(h.enteredAt)}</td>
                  <td className="py-1 text-right tabular-nums text-zinc-600">{h.days ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h3 className="text-xs font-medium text-zinc-700">Activity, newest first</h3>
      {deal.activity.length === 0 ? (
        <p className="mt-1 text-sm text-zinc-400">Nothing logged in HubSpot yet.</p>
      ) : (
        <ul className="mt-1 divide-y divide-zinc-100">
          {deal.activity.map((a) => (
            <li key={a.id} className="py-1.5 text-xs">
              <span className="font-medium text-zinc-900">{ACTIVITY_LABEL[a.meetingType ?? a.type] ?? a.type}</span>
              {a.direction === "from_client" && <span className="text-zinc-500"> · from the client</span>}
              {a.direction === "from_flagship" && <span className="text-zinc-500"> · from Flagship</span>}
              <span className="text-zinc-500"> · {shortDateTime(a.at)}</span>
              {a.upcoming && <span className="ml-1 rounded bg-blue-50 px-1 text-[10px] text-blue-700">upcoming</span>}
              {a.summary && <span className="block text-zinc-600">{a.summary}</span>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Documents({ deal }: { deal: DealDetail }) {
  const { deck, prepDoc, preRead, contractUrl, contracts } = deal.documents;
  const unsaved = !contractUrl ? contracts.find((c) => c.url) : undefined;
  return (
    <Panel title="Documents">
      <ul className="divide-y divide-zinc-100">
        <LinkField dealId={deal.id} field="deck" label="Proposal deck (Figma)" url={deck?.url ?? null}
          warn={deck !== null && !deck.figma} note={deck && !deck.figma ? "This link isn't a Figma link." : undefined} />
        <LinkField dealId={deal.id} field="prepDoc" label="Proposal prep doc (Google Doc)" url={prepDoc} />
        <LinkField dealId={deal.id} field="contract" label="Contract (PandaDoc)" url={contractUrl}
          warn={!!unsaved} suggestion={unsaved?.url ?? undefined}
          note={unsaved ? "Found in PandaDoc, but not saved on the deal yet." : undefined} />
        <LinkField dealId={deal.id} field="preRead" label="Pre-read (optional)" url={preRead} />
      </ul>

      {contracts.length > 0 && (
        <div className="mt-2 space-y-2 border-t border-zinc-100 pt-3">
          <h3 className="text-xs font-medium text-zinc-700">PandaDoc</h3>
          {contracts.map((c) => (
            <div key={c.name} className="rounded border border-zinc-200 p-2 text-xs">
              {c.url ? (
                <a href={c.url} target="_blank" rel="noreferrer" className="font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-2">
                  {c.name}
                </a>
              ) : (
                <span className="font-medium text-zinc-900">{c.name}</span>
              )}
              <span className="mt-1 block text-zinc-600">
                <span className={`rounded px-1 ${c.status === "completed" ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100"}`}>
                  {CONTRACT_STATUS[c.status] ?? c.status}
                </span>
                {c.sentAt && ` · sent ${shortDate(c.sentAt)}`}
                {c.completedAt && ` · signed ${shortDate(c.completedAt)}`}
                {c.daysWaiting !== null && ` · ${plural(c.daysWaiting, "day")} waiting for signature`}
              </span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Contacts({ deal }: { deal: DealDetail }) {
  return (
    <Panel title="Contacts">
      {deal.contacts.length === 0 ? (
        <p className="text-sm font-medium text-red-700">No contact on the deal.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {deal.contacts.map((c) => (
            <li key={c.id} className="py-2 text-sm">
              <span className="block text-zinc-900">{c.name}</span>
              {c.title && <span className="block text-xs text-zinc-500">{c.title}</span>}
              {c.email && (
                <a href={`mailto:${c.email}`} className="block text-xs text-zinc-600 underline decoration-zinc-300 underline-offset-2">
                  {c.email}
                </a>
              )}
              <span className="block text-xs text-zinc-500">
                Last contacted: {c.lastContactedAt ? shortDate(c.lastContactedAt) : "never"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
