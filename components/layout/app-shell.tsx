import Link from "next/link";
import type { ReactNode } from "react";
import type { TeamMember } from "@/lib/auth";
import { longDate } from "@/lib/format";
import { NavLinks } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

// Every signed-in page: the navigation bar on the left, the page on the right.
// The bar is brand black in both day and night mode, so its colours are fixed values
// (not the greys that switch with the mode).

export function AppShell({
  member, usingSampleData, today, children,
}: {
  member: TeamMember;
  usingSampleData: boolean;
  today: Date;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1">
      <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col bg-[#141414] px-2 py-4 text-[#f5f5f5] lg:w-56 lg:px-3">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#dffe40] text-sm font-bold text-[#141414]">F</span>
          <span className="hidden text-sm leading-tight font-semibold text-[#fff] lg:block">
            Flagship
            <span className="block text-xs font-normal text-[#9b9b9b]">Sales dashboard</span>
          </span>
        </Link>

        <NavLinks admin={member.role === "admin"} />

        <div className="space-y-1 border-t border-[#ffffff1a] pt-3">
          <ThemeToggle />
          <div className="hidden px-3 pt-2 lg:block">
            <p className="truncate text-sm font-medium text-[#fff]">{member.name}</p>
            <p className="truncate text-xs text-[#9b9b9b]">
              {member.role === "viewer" ? "View only" : member.title ?? ""}
            </p>
          </div>
          <form action="/auth/signout" method="post">
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#f5f5f5b3] hover:bg-[#ffffff0f] hover:text-[#fff]" title="Sign out">
              <span aria-hidden className="flex w-5 justify-center"><SignOutIcon /></span>
              <span className="hidden lg:inline">Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col bg-zinc-50">
        {usingSampleData && (
          <p className="border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs text-amber-900">
            <strong>Sample data.</strong> These are made-up deals for testing, not HubSpot. The dashboard is
            pretending today is {longDate(today)}.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}

const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function SignOutIcon() {
  return <svg {...icon}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>;
}

/** The page's title row: a heading on the left, anything else (filters, switches) on the right. */
export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold text-zinc-900">{title}</h1>
      {children}
    </div>
  );
}
