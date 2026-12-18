"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// The main menu in the navigation bar. Highlights the page you're on; a deal
// page counts as part of the pipeline.

const NAV: { label: string; href: string; icon: ReactNode; on: (path: string) => boolean; adminOnly?: boolean }[] = [
  { label: "Dashboard", href: "/", icon: <DashboardIcon />, on: (p) => p === "/" },
  { label: "Pipeline", href: "/pipeline", icon: <PipelineIcon />, on: (p) => p.startsWith("/pipeline") || p.startsWith("/deals") },
  { label: "Actions", href: "/actions", icon: <ActionsIcon />, on: (p) => p.startsWith("/actions") },
  { label: "Settings", href: "/settings", icon: <SettingsIcon />, on: (p) => p.startsWith("/settings"), adminOnly: true },
];

export function NavLinks({ admin }: { admin: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
      {NAV.filter((n) => !n.adminOnly || admin).map((n) => {
        const on = n.on(path);
        return (
          <Link
            key={n.href}
            href={n.href}
            title={n.label}
            aria-current={on ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
              on ? "bg-[#ffffff1a] font-medium text-[#fff] shadow-[inset_3px_0_0_#22d3ee]" : "text-[#e0e3ffb3] hover:bg-[#ffffff0f] hover:text-[#fff]"
            }`}
          >
            <span aria-hidden className="flex w-5 justify-center">{n.icon}</span>
            <span className="hidden lg:inline">{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function DashboardIcon() {
  return <svg {...icon}><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>;
}
function PipelineIcon() {
  return <svg {...icon}><rect x="3" y="4" width="4.5" height="16" rx="1.2" /><rect x="9.75" y="4" width="4.5" height="11" rx="1.2" /><rect x="16.5" y="4" width="4.5" height="7" rx="1.2" /></svg>;
}
function ActionsIcon() {
  return <svg {...icon}><path d="M9 6h11M9 12h11M9 18h11" /><path d="M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17" /></svg>;
}
function SettingsIcon() {
  return <svg {...icon}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>;
}
