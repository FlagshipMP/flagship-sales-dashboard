import Link from "next/link";
import { LiveStatus } from "@/components/board/live-status";
import { TodoLists } from "@/components/actions/todo-list";
import { PageHeading } from "@/components/layout/app-shell";
import { getCurrentMember } from "@/lib/auth";
import { getActionData } from "@/lib/data/actions";
import { getSettings } from "@/lib/data/dashboard";

// Actions: each person's to-do list, with stale deals and SOP gaps alongside.
// Opens on the signed-in person's own list; "Everyone" shows a list per person.
export default async function ActionsPage({ searchParams }: PageProps<"/actions">) {
  const [member, settings, params] = await Promise.all([getCurrentMember(), getSettings(), searchParams]);
  const data = await getActionData(settings.today);
  const requested = Array.isArray(params.person) ? params.person[0] : params.person;
  const ownList = data.people.some((p) => p.slug === member.slug) ? member.slug : "all";
  const person = requested === "all" || data.people.some((p) => p.slug === requested) ? requested! : ownList;

  return (
        <div className="mx-auto w-full max-w-7xl space-y-6 p-6">
          <PageHeading title="Actions">
            <div className="flex flex-wrap items-center gap-3">
              <LiveStatus />
            <nav aria-label="Show the list for" className="flex flex-wrap gap-1 rounded-lg border border-zinc-200 bg-white p-1 text-sm">
              {[{ slug: "all", name: "Everyone" }, ...data.people].map((p) => (
                <Link
                  key={p.slug}
                  href={`/actions?person=${p.slug}`}
                  aria-current={p.slug === person ? "page" : undefined}
                  className={`rounded-md px-3 py-1 ${p.slug === person ? "bg-zinc-900 font-medium text-white" : "text-zinc-600 hover:text-zinc-900"}`}
                >
                  {p.name}
                  {p.slug === member.slug && " (you)"}
                </Link>
              ))}
            </nav>
            </div>
          </PageHeading>
          <TodoLists data={data} today={settings.today} person={person} />
        </div>
  );
}
