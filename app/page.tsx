import { getCurrentMember } from "@/lib/auth";

// Milestone 2.0 placeholder. The tiles, board and action bar replace this in 2.2–2.4.
export default async function DashboardPage() {
  const member = await getCurrentMember();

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
      <section className="p-6 text-sm text-zinc-600">
        You&apos;re signed in. The revenue tiles, pipeline board and action views arrive in the next milestones.
      </section>
    </main>
  );
}
