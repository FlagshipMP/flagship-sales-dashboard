import { ACTION_VIEWS, ActionBar, type ActionView } from "@/components/actions/action-bar";
import { ActionDrawer } from "@/components/actions/action-drawer";
import { isOverdue } from "@/lib/rules/actions";
import { PipelineBoard } from "@/components/board/pipeline-board";
import { RevenuePanel } from "@/components/metrics/revenue-panel";
import { getCurrentMember } from "@/lib/auth";
import { getActionData } from "@/lib/data/actions";
import { getBoardData } from "@/lib/data/board";
import { getDashboardData } from "@/lib/data/dashboard";
import { SiteHeader } from "@/components/layout/site-header";
import { ReadOnly } from "@/components/writes/read-only";

// Revenue panel, then the pipeline board with the action bar beside it.
export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const requestedYear = Number(one(params.year)) || undefined;
  const [member, data] = await Promise.all([getCurrentMember(), getDashboardData(requestedYear)]);
  const [board, actions] = await Promise.all([getBoardData(data.today), getActionData(data.today)]);

  // The action bar opens on the signed-in person's own list; "all" shows everyone.
  const requested = one(params.person);
  const ownList = actions.people.some((p) => p.slug === member.slug) ? member.slug : "all";
  const person = requested === "all" || actions.people.some((p) => p.slug === requested) ? requested! : ownList;
  const view = ACTION_VIEWS.includes(one(params.view) as ActionView) ? (one(params.view) as ActionView) : "overdue";

  // Keep the year being viewed when the action bar changes person or view
  const yearKeep: Record<string, string> = requestedYear && data.goal?.year === requestedYear ? { year: String(requestedYear) } : {};

  return (
    <ReadOnly value={member.role === "viewer"}>
    <main className="flex flex-1 flex-col bg-zinc-50">
      <SiteHeader member={member} usingSampleData={data.usingSampleData} today={data.today} />

      <div className="mx-auto w-full max-w-6xl space-y-8 p-6">
        <RevenuePanel data={data} yearHref={(y) => `/?${new URLSearchParams({ year: String(y), person, view })}`} />
      </div>
      <div className="grid w-full gap-6 px-6 pb-10 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <PipelineBoard board={board} />
        </div>
        <ActionDrawer count={actions.tasks.filter((t) => isOverdue(t, data.today) && (person === "all" || t.ownerSlug === person)).length}>
          <ActionBar
            data={actions}
            today={data.today}
            person={person}
            me={member.slug}
            view={view}
            keep={yearKeep}
          />
        </ActionDrawer>
      </div>
    </main>
    </ReadOnly>
  );
}
