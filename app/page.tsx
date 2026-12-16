import { PipelineBoard } from "@/components/board/pipeline-board";
import { RevenuePanel } from "@/components/metrics/revenue-panel";
import { getCurrentMember } from "@/lib/auth";
import { getBoardData } from "@/lib/data/board";
import { getDashboardData } from "@/lib/data/dashboard";
import { longDate } from "@/lib/format";

// Revenue panel and pipeline board. The action bar joins in 2.4.
export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const [member, data, params] = await Promise.all([getCurrentMember(), getDashboardData(), searchParams]);
  const split = params.clients === "split";
  const board = await getBoardData(data.today);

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
      <div className="w-full px-6 pb-10">
        <PipelineBoard board={board} />
      </div>
    </main>
  );
}
