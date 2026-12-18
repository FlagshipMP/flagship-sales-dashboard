import Link from "next/link";
import type { ReactNode } from "react";
import { days, money, monthLabelLong, percent } from "@/lib/format";
import { DEFINITIONS } from "@/lib/rules/definitions";
import {
  averageDaysInStage, daysToClose, dealsByStage, nurtureCount, openPipeline, winRate,
} from "@/lib/rules/metrics";
import { buildPacing } from "@/lib/rules/pacing";
import { centralParts } from "@/lib/rules/time";
import type { DashboardData } from "@/lib/data/dashboard";
import { MonthlyBars } from "./monthly-bars";

// "$4.7M", "$4.2M": the goal as the PRD's definitions write it
const millions = (n: number) => `$${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;

export function RevenuePanel({ data, split }: { data: DashboardData; split: boolean }) {
  if (!data.goal) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        There&rsquo;s no sales goal set for this year yet, so the revenue tiles can&rsquo;t be shown.
      </p>
    );
  }
  const { today, stages, deals, visits } = data;
  const pacing = buildPacing({
    goal: data.goal.amount,
    year: data.goal.year,
    today,
    wonDeals: deals
      .filter((d) => d.pipeline === "new_business" && d.stage === "closed_won" && d.closeDate)
      .map((d) => ({ amount: d.amount, closeDate: d.closeDate!, clientType: d.clientType })),
    locks: data.locks,
  });
  const pipeline = openPipeline(deals, stages);
  const byStage = dealsByStage(deals, stages);
  const speed = daysToClose(deals, visits, today);
  const stageDays = averageDaysInStage(visits, stages, today);
  const wins = winRate(deals, visits, stages, today);
  const ahead = pacing.ytd - pacing.goalToDate;
  // Showing next year's goal ahead of time (no goal set for the current year)
  const notStarted = centralParts(today).year < pacing.year;

  return (
    <section aria-labelledby="revenue-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="revenue-heading" className="text-sm font-semibold text-zinc-900">Revenue and pacing</h2>
        <nav aria-label="Split revenue by client type" className="flex rounded-md border border-zinc-200 bg-white p-0.5 text-xs">
          <ToggleLink href="/" active={!split}>All clients</ToggleLink>
          <ToggleLink href="/?clients=split" active={split}>New vs returning</ToggleLink>
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label={`Contracted revenue, ${pacing.year} to date`} definition={DEFINITIONS.revenueYtd.replace("2027", String(pacing.year))}>
          <Value big>{money(pacing.ytd)}</Value>
          {split && (
            <Detail>New {money(pacing.ytdNew)} · Returning {money(pacing.ytdReturning)}</Detail>
          )}
        </Tile>

        <Tile label="Pacing to goal" definition={DEFINITIONS.pacing.replace("$4.7M", millions(pacing.goal)).replace("2027", String(pacing.year))}>
          {notStarted ? (
            <Value>Starts January 1</Value>
          ) : pacing.goalMet ? (
            <Value>Goal met</Value>
          ) : (
            <Value>{money(Math.abs(ahead))} {ahead >= 0 ? "ahead" : "behind"}</Value>
          )}
          <Detail>{money(pacing.ytd)} vs. {money(pacing.goalToDate)} goal to date</Detail>
          <Detail>{money(pacing.stillNeeded)} still needed of {money(pacing.goal)}</Detail>
          {pacing.current && (
            <Detail>
              {monthLabelLong(pacing.current.label)} target {money(pacing.current.target)}: {money(pacing.current.actual)} so far,{" "}
              {money(pacing.current.remaining)} to go
            </Detail>
          )}
        </Tile>

        <Tile label="Open pipeline" definition={DEFINITIONS.openPipeline}>
          <Value>{money(pipeline.total)}</Value>
          <Detail>
            {pipeline.count} open deals
            {pipeline.missingAmount > 0 && ` · ${pipeline.missingAmount} with no Amount`}
          </Detail>
        </Tile>

        <Tile label="Win rate, Proposal to Closed Won" definition={DEFINITIONS.winRate}>
          <Value>{wins.rate === null ? "–" : percent(wins.rate)}</Value>
          <Detail>
            {wins.won} won, {wins.lost} lost
            {wins.dollarRate !== null && ` · ${percent(wins.dollarRate)} by dollars`}
          </Detail>
        </Tile>
      </div>

      <Tile label="Contracted revenue by month" definition={DEFINITIONS.revenueByMonth}>
        <div className="mt-2">
          <MonthlyBars months={pacing.months} split={split} year={pacing.year} />
        </div>
      </Tile>

      <div className="grid gap-4 lg:grid-cols-3">
        <Tile label="Deals in each stage" definition={DEFINITIONS.dealsInStage}>
          <Rows rows={byStage.map((s) => [s.label, `${s.count} · ${money(s.total)}`])} />
          <Detail>Nurture pipeline: {nurtureCount(deals)} deals (not counted above)</Detail>
        </Tile>

        <Tile label="Average days in each stage" definition={DEFINITIONS.daysInStage}>
          <Rows rows={stageDays.map((s) => [s.label, s.average === null ? "–" : days(s.average)])} />
        </Tile>

        <Tile label="Days to close" definition={DEFINITIONS.daysToClose}>
          <Value>{speed.median === null ? "–" : `${days(speed.median)}`}</Value>
          <Detail>
            Median{speed.average !== null && ` · average ${days(speed.average)}`} · {speed.count} deals won
          </Detail>
        </Tile>
      </div>
    </section>
  );
}

function Tile({ label, definition, children }: { label: string; definition: string; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-lg border border-zinc-200 bg-white p-4">
      <h3 className="text-xs font-medium text-zinc-500">{label}</h3>
      <div className="mt-1 flex-1">{children}</div>
      <p className="mt-3 border-t border-zinc-100 pt-2 text-[11px] leading-snug text-zinc-500">{definition}</p>
    </div>
  );
}

function Value({ children, big }: { children: ReactNode; big?: boolean }) {
  return <p className={`${big ? "text-3xl" : "text-2xl"} font-semibold tabular-nums text-zinc-900`}>{children}</p>;
}

function Detail({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-xs tabular-nums text-zinc-600">{children}</p>;
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-1 divide-y divide-zinc-100 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between py-1">
          <dt className="text-zinc-600">{k}</dt>
          <dd className="tabular-nums text-zinc-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function ToggleLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`rounded px-2.5 py-1 ${active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"}`}>
      {children}
    </Link>
  );
}
