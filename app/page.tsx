import { ACTION_VIEWS, ActionBar, type ActionView } from "@/components/actions/action-bar";
import { PipelineBoard } from "@/components/board/pipeline-board";
import { RevenuePanel } from "@/components/metrics/revenue-panel";
import { getCurrentMember } from "@/lib/auth";
import { getActionData } from "@/lib/data/actions";
import { getBoardData } from "@/lib/data/board";
import { getDashboardData } from "@/lib/data/dashboard";
import { longDate } from "@/lib/format";

// Revenue panel, then the pipeline board with the action bar beside it.
export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const [member, data, params] = await Promise.all([getCurrentMember(), getDashboardData(), searchParams]);
  const split = params.clients === "split";
  const [board, actions] = await Promise.all([getBoardData(data.today), getActionData(data.today)]);

  // The action bar opens on the signed-in person's own list; "all" shows everyone.
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const requested = one(params.person);
  const ownList = actions.people.some((p) => p.slug === member.slug) ? member.slug : "all";
  const person = requested === "all" || actions.people.some((p) => p.slug === requested) ? requested! : ownList;
  const view = ACTION_VIEWS.includes(one(params.view) as ActionView) ? (one(params.view) as ActionView) : "overdue";

  return (
    <main className="flex flex-1 flex-col bg-zinc-50">
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
        <h1 className="text-base font-semibold text-zinc-900">Flagship Sales Dashboard</h1>
        <div className="flex items-center gap-4 text-sm text-zinc-600">
          <span>
            {member.name}
            {member.title ? ` · ${member.title}` : ""}
          </span>
          <form action="/auth/signout" method="post">
            <button className="text-zinc-500 underline-offset-2 hover:underline">Sign out</button>
          </form>
        </div>
      </header>

      {data.usingSampleData && (
        <p className="border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs text-amber-900">
          <strong>Sample data.</strong> These are made-up deals for testing, not HubSpot. The dashboard is
          pretending today is {longDate(data.today)}.
        </p>
      )}

      <div className="mx-auto w-full max-w-6xl space-y-8 p-6">
        <RevenuePanel data={data} split={split} />
      </div>
      <div className="grid w-full gap-6 px-6 pb-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <PipelineBoard board={board} />
        </div>
        <aside className="order-first xl:order-last xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:self-start xl:overflow-y-auto">
          <ActionBar
            data={actions}
            today={data.today}
            person={person}
            me={member.slug}
            view={view}
            keep={split ? { clients: "split" } : {}}
          />
        </aside>
      </div>
    </main>
  );
}
