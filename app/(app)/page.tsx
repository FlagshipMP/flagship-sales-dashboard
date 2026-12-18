import { LiveStatus } from "@/components/board/live-status";
import { PageHeading } from "@/components/layout/app-shell";
import { RevenuePanel } from "@/components/metrics/revenue-panel";
import { getCurrentMember } from "@/lib/auth";
import { getDashboardData } from "@/lib/data/dashboard";

// The dashboard: revenue, pacing, pipeline numbers and sales speed.
export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const requestedYear = Number(one(params.year)) || undefined;
  const [, data] = await Promise.all([getCurrentMember(), getDashboardData(requestedYear)]);

  return (
        <div className="mx-auto w-full max-w-7xl space-y-6 p-6">
          <PageHeading title="Dashboard">
            <LiveStatus />
          </PageHeading>
          <RevenuePanel data={data} yearHref={(y) => `/?year=${y}`} />
        </div>
  );
}
