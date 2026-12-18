import Link from "next/link";
import type { TeamMember } from "@/lib/auth";
import { longDate } from "@/lib/format";

/** The top bar on every page, plus the "Sample data" banner while sample data is loaded. */
export function SiteHeader({ member, usingSampleData, today }: { member: TeamMember; usingSampleData: boolean; today: Date }) {
  return (
    <>
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
        <h1 className="text-base font-semibold text-zinc-900">
          <Link href="/">Flagship Sales Dashboard</Link>
        </h1>
        <div className="flex items-center gap-4 text-sm text-zinc-600">
          <span>
            {member.name}
            {member.title ? ` · ${member.title}` : ""}
          </span>
          {member.role === "admin" && (
            <Link href="/settings" className="text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline">Settings</Link>
          )}
          {member.role === "viewer" && (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">View only</span>
          )}
          <form action="/auth/signout" method="post">
            <button className="text-zinc-500 underline-offset-2 hover:underline">Sign out</button>
          </form>
        </div>
      </header>

      {usingSampleData && (
        <p className="border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs text-amber-900">
          <strong>Sample data.</strong> These are made-up deals for testing, not HubSpot. The dashboard is
          pretending today is {longDate(today)}.
        </p>
      )}
    </>
  );
}
