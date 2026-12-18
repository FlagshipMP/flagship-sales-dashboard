import Link from "next/link";
import type { ReactNode } from "react";
import { days, money, monthLabelLong, percent } from "@/lib/format";
import { DEFINITIONS } from "@/lib/rules/definitions";
import {
  averageDaysInStage, daysToClose, dealsByStage, nurtureCount, openPipeline, winRate,
} from "@/lib/rules/metrics";
import { forecast, pipelineByClientType, returningRevenue, weightedPipeline } from "@/lib/rules/forecast";
import { buildPacing } from "@/lib/rules/pacing";
import { centralParts } from "@/lib/rules/time";
import type { DashboardData } from "@/lib/data/dashboard";
import { MonthlyBars } from "./monthly-bars";

// "$4.7M", "$4.2M": the goal as the PRD's definitions write it
const millions = (n: number) => `$${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;

export function RevenuePanel({ data, yearHref }: { data: DashboardData; yearHref: (year: number) => string }) {
  if (!data.goal) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        There&rsquo;s no sales goal set for this year yet, so the revenue tiles can&rsquo;t be shown.
      </p>
    );
  }
  const { today, stages, deals, visits } = data;
  const year = data.goal.year;
  const pacing = buildPacing({
    goal: data.goal.amount,
    year,
    today,
    wonDeals: deals
      .filter((d) => d.pipeline === "new_business" && d.stage === "closed_won" && d.closeDate)
      .map((d) => ({ amount: d.amount, closeDate: d.closeDate!, clientType: d.clientType })),
    locks: data.locks,
    manualTargets: data.goal.manualTargets,
  });
  const pipeline = openPipeline(deals, stages);
  const weighted = weightedPipeline(deals, stages);
  const split = pipelineByClientType(deals, stages);
  const returning = returningRevenue(deals, year, today);
  const fc = forecast(deals, visits, stages, today, year);
  const byStage = dealsByStage(deals, stages);
  const speed = daysToClose(deals, visits, today);
  const stageDays = averageDaysInStage(visits, stages, today);
  const salesStages = stageDays.filter((s) => !BEFORE_FIRST_CALL.includes(s.key));
  const earlyStages = stageDays.filter((s) => BEFORE_FIRST_CALL.includes(s.key));
  const wins = winRate(deals, visits, stages, today);
  const ahead = pacing.ytd - pacing.goalToDate;
  const expected = pacing.ytd + fc.inYear;
  const goalShort = millions(pacing.goal);
  // Showing next year's goal ahead of time (no goal set for the current year)
  const notStarted = centralParts(today).year < year;
  const forYear = (text: string) => text.replaceAll("2027", String(year)).replaceAll("$4.7M", goalShort);
  const probabilities = stages
    .filter((s) => s.isOpen && s.probability !== null && s.probability !== undefined)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => `${s.label} ${percent(s.probability!)}`)
    .join(", ");

  return (
    <section aria-labelledby="revenue-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="revenue-heading" className="text-sm font-semibold text-zinc-900">Revenue and pacing</h2>
        {data.years.length > 1 && (
          <nav aria-label="Year shown" className="flex rounded-md border border-zinc-200 bg-white p-0.5 text-xs">
            {data.years.map((y) => (
              <Link key={y} href={yearHref(y)} aria-current={y === year ? "page" : undefined}
                className={`rounded px-2.5 py-1 tabular-nums ${y === year ? "bg-brand font-medium text-ink" : "text-zinc-600 hover:text-zinc-900"}`}>
                {y}
              </Link>
            ))}
          </nav>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label={`Contracted revenue, ${year} to date`} definition={forYear(DEFINITIONS.revenueYtd)}>
          <Value big>{money(pacing.ytd)}</Value>
        </Tile>

        <Tile label={`Pacing to the ${year} goal`} definition={forYear(data.goal.manualTargets ? DEFINITIONS.pacingManual : DEFINITIONS.pacing)}>
          <p className="text-xs font-medium text-zinc-900">Annual goal {money(pacing.goal)}</p>
          {notStarted ? (
            <Value>Starts January 1</Value>
          ) : pacing.goalMet ? (
            <Value>Goal met</Value>
          ) : (
            <Value>{money(Math.abs(ahead))} {ahead >= 0 ? "ahead" : "behind"}</Value>
          )}
          <Detail>{money(pacing.ytd)} vs. {money(pacing.goalToDate)} goal to date</Detail>
          <Detail>Gap to goal: {money(pacing.stillNeeded)} still needed</Detail>
          {pacing.current && (
            <Detail>
              {monthLabelLong(pacing.current.label)} target {money(pacing.current.target)}: {money(pacing.current.actual)} so far,{" "}
              {money(pacing.current.remaining)} to go
            </Detail>
          )}
        </Tile>

        <Tile label={`Forecast pacing, ${year}`} definition={forYear(DEFINITIONS.forecastPacing)}>
          <Value>{money(expected)}</Value>
          <Detail>
            {percent(expected / pacing.goal)} of the {goalShort} goal ·{" "}
            {expected >= pacing.goal ? `${money(expected - pacing.goal)} over` : `${money(pacing.goal - expected)} short`}
          </Detail>
          <Detail>{money(pacing.ytd)} contracted + {money(fc.inYear)} weighted forecast</Detail>
          {fc.afterYear.count > 0 && (
            <Detail>
              {fc.afterYear.count} {fc.afterYear.count === 1 ? "deal" : "deals"} estimated after December ({money(fc.afterYear.weighted)} weighted) not counted
            </Detail>
          )}
        </Tile>

        <Tile label="Win rate, Proposal to Closed Won" definition={DEFINITIONS.winRate}>
          <Value>{wins.rate === null ? "–" : percent(wins.rate)}</Value>
          <Detail>
            {wins.won} won, {wins.lost} lost
            {wins.dollarRate !== null && ` · ${percent(wins.dollarRate)} by dollars`}
          </Detail>
        </Tile>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Tile label="Open pipeline" definition={`${DEFINITIONS.openPipeline} ${DEFINITIONS.weightedPipeline.replace("{probabilities}", probabilities)}`}>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <div>
              <Value>{money(pipeline.total)}</Value>
              <p className="text-xs text-zinc-500">Open</p>
            </div>
            <div>
              <Value>{money(weighted)}</Value>
              <p className="text-xs text-zinc-500">Weighted</p>
            </div>
          </div>
          <Detail>
            {pipeline.count} open deals
            {pipeline.missingAmount > 0 && ` · ${pipeline.missingAmount} with no Amount`}
          </Detail>
        </Tile>

        <Tile label="Open pipeline, new vs. returning clients" definition={DEFINITIONS.pipelineByClient}>
          <Rows
            rows={[
              ["New clients", `${dealCount(split.new.count)} · ${money(split.new.total)}`],
              ["Returning clients", `${dealCount(split.returning.count)} · ${money(split.returning.total)}`],
              ...(split.notSet.count > 0
                ? [["Client type not set", `${dealCount(split.notSet.count)} · ${money(split.notSet.total)}`] as [string, string]]
                : []),
            ]}
          />
        </Tile>

        <Tile label={`Returning-client revenue, ${year}`} definition={forYear(DEFINITIONS.returningRevenue)}>
          <Value>{money(returning.total)}</Value>
          <Detail>
            {returning.sows} returning-client {returning.sows === 1 ? "SOW" : "SOWs"} signed
            {pacing.ytd > 0 && ` · ${percent(returning.total / pacing.ytd)} of contracted revenue`}
          </Detail>
        </Tile>
      </div>

      <Tile label="Contracted revenue and forecast by month" definition={`${DEFINITIONS.revenueByMonth} ${DEFINITIONS.forecastByMonth}`}>
        <div className="mt-2">
          <MonthlyBars months={pacing.months} forecast={fc.byMonth} year={year} />
        </div>
      </Tile>

      <div className="grid gap-4 lg:grid-cols-3">
        <Tile label="Deals in each stage" definition={DEFINITIONS.dealsInStage}>
          <Rows rows={byStage.map((s) => [s.label, `${s.count} · ${money(s.total)}`])} />
          <Detail>Nurture pipeline: {nurtureCount(deals)} deals (not counted above)</Detail>
        </Tile>

        <Tile label="Average days in each stage" definition={DEFINITIONS.daysInStage}>
          <Rows rows={salesStages.map((s) => [s.label, s.average === null ? "–" : days(s.average)])} />
          <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">Before the first call</p>
          <Rows muted rows={earlyStages.map((s) => [s.label, s.average === null ? "–" : days(s.average)])} />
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

// Shown apart in "Average days in each stage": not part of sales speed
const BEFORE_FIRST_CALL = ["target", "new_lead"];
const dealCount = (n: number) => `${n} ${n === 1 ? "deal" : "deals"}`;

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

function Rows({ rows, muted }: { rows: [string, string][]; muted?: boolean }) {
  return (
    <dl className="mt-1 divide-y divide-zinc-100 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between py-1">
          <dt className={muted ? "text-zinc-400" : "text-zinc-600"}>{k}</dt>
          <dd className={`tabular-nums ${muted ? "text-zinc-500" : "text-zinc-900"}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
