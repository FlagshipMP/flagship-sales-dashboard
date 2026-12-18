import Link from "next/link";
import type { ReactNode } from "react";
import { monthLabelLong, moneyParts, moneyShort, percent } from "@/lib/format";
import { DEFINITIONS } from "@/lib/rules/definitions";
import {
  averageDaysInStage, daysToClose, dealsByStage, nurtureCount, openPipeline, winRate,
} from "@/lib/rules/metrics";
import { forecast, pipelineByClientType, returningRevenue, weightedPipeline } from "@/lib/rules/forecast";
import { buildPacing } from "@/lib/rules/pacing";
import { centralParts } from "@/lib/rules/time";
import type { DashboardData } from "@/lib/data/dashboard";
import { Gauge } from "./gauge";
import { InfoTip } from "./info-tip";
import { MonthlyBars } from "./monthly-bars";

// Target windows for the two dials (Meredith, Dec 18 2026)
const WIN_RATE_WINDOW = [0.4, 0.55] as const;
const DAYS_TO_CLOSE_WINDOW = [20, 30] as const;

/**
 * The dashboard: numbers first, words kept short. How each number is worked
 * out sits behind the ⓘ beside its title.
 */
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
  const expected = pacing.ytd + fc.inYear;
  const goalShort = moneyShort(pacing.goal);
  // Showing next year's goal ahead of time (no goal set for the current year)
  const notStarted = centralParts(today).year < year;
  const forYear = (text: string) => text.replaceAll("2027", String(year)).replaceAll("$4.7M", goalShort);
  const probabilities = stages
    .filter((s) => s.isOpen && s.probability !== null && s.probability !== undefined)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => `${s.label} ${percent(s.probability!)}`)
    .join(", ");
  const negotiation = stages.find((s) => s.key === "negotiation");
  const monthTarget = pacing.current ?? (notStarted ? pacing.months[0] : null);

  return (
    <section aria-label="Revenue and pacing" className="space-y-4">
      {data.years.length > 1 && (
        <div className="flex justify-end">
          <nav aria-label="Year shown" className="flex rounded-lg border border-zinc-200 bg-white p-0.5 text-xs">
            {data.years.map((y) => (
              <Link key={y} href={yearHref(y)} aria-current={y === year ? "page" : undefined}
                className={`rounded-md px-3 py-1 tabular-nums ${y === year ? "bg-brand font-medium text-ink" : "text-zinc-600 hover:text-zinc-900"}`}>
                {y}
              </Link>
            ))}
          </nav>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label={`Contracted revenue ${year}`} info={forYear(DEFINITIONS.revenueYtd)}>
          <Big n={pacing.ytd} />
          <Progress share={pacing.ytd / pacing.goal} caption={`${percent(pacing.ytd / pacing.goal)} of the ${goalShort} goal`} />
        </Tile>

        <Tile label={`Pacing to the ${year} goal`} info={forYear(data.goal.manualTargets ? DEFINITIONS.pacingManual : DEFINITIONS.pacing)}>
          <dl className="divide-y divide-zinc-100">
            <Stat value={moneyShort(pacing.goal)} label="Goal" />
            <Stat value={pacing.goalMet ? "Met" : moneyShort(pacing.stillNeeded)} label="Gap" />
            <Stat
              value={monthTarget ? moneyShort(monthTarget.target) : "–"}
              label={monthTarget ? `${monthLabelLong(monthTarget.label)} target` : "Month target"}
            />
          </dl>
          {notStarted && <p className="mt-3 text-xs text-zinc-500">Starts January 1</p>}
        </Tile>

        <Tile label={`Forecast pacing ${year}`} info={forYear(DEFINITIONS.forecastPacing)}>
          <Big n={expected} />
          <Progress share={expected / pacing.goal} caption={`${percent(expected / pacing.goal)} of the ${goalShort} goal`} />
          <p className="mt-2 text-xs text-zinc-500 tabular-nums">
            {moneyShort(pacing.ytd)} contracted + {moneyShort(fc.inYear)} {negotiation?.label ?? "Negotiation"}
          </p>
        </Tile>

        <Tile label="Win rate" info={DEFINITIONS.winRate}>
          <Gauge
            value={wins.rate === null ? null : wins.rate * 100}
            min={0} max={100} low={WIN_RATE_WINDOW[0] * 100} high={WIN_RATE_WINDOW[1] * 100}
            format={(n) => `${Math.round(n)}%`} unit="%" label="Win rate, Proposal to Closed Won"
          />
          <p className="mt-1 text-center text-xs text-zinc-500 tabular-nums">{wins.won} won · {wins.lost} lost</p>
        </Tile>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Tile label="Open pipeline" info={`${DEFINITIONS.openPipeline} ${DEFINITIONS.weightedPipeline.replace("{probabilities}", probabilities)}`}>
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
            <div>
              <Big n={pipeline.total} />
              <p className="text-xs text-zinc-500">Open</p>
            </div>
            <div>
              <Big n={weighted} small />
              <p className="text-xs text-zinc-500">Weighted</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-zinc-500 tabular-nums">
            {dealCount(pipeline.count)}
            {pipeline.missingAmount > 0 && ` · ${pipeline.missingAmount} with no Amount`}
          </p>
        </Tile>

        <Tile label="Open pipeline by client" info={DEFINITIONS.pipelineByClient}>
          <Rows
            rows={[
              ["New", dealCount(split.new.count), moneyShort(split.new.total)],
              ["Returning", dealCount(split.returning.count), moneyShort(split.returning.total)],
              ...(split.notSet.count > 0
                ? [["Not set", dealCount(split.notSet.count), moneyShort(split.notSet.total)] as Row]
                : []),
            ]}
          />
        </Tile>

        <Tile label={`Returning-client revenue ${year}`} info={forYear(DEFINITIONS.returningRevenue)}>
          <Big n={returning.total} />
          <p className="mt-2 text-xs text-zinc-500 tabular-nums">
            {returning.sows} {returning.sows === 1 ? "SOW" : "SOWs"}
            {pacing.ytd > 0 && ` · ${percent(returning.total / pacing.ytd)} of contracted`}
          </p>
        </Tile>
      </div>

      <Tile label="Revenue by month" info={`${DEFINITIONS.revenueByMonth} ${DEFINITIONS.forecastByMonth}`}>
        <div className="mt-2">
          <MonthlyBars months={pacing.months} forecast={fc.byMonth} year={year} />
        </div>
      </Tile>

      <div className="grid gap-4 lg:grid-cols-3">
        <Tile label="Deals in each stage" info={DEFINITIONS.dealsInStage}>
          <Rows rows={byStage.map((s) => [s.label, String(s.count), moneyShort(s.total)])} />
          <p className="mt-2 text-xs text-zinc-500">Nurture: {nurtureCount(deals)} deals, not counted</p>
        </Tile>

        <Tile label="Average days in each stage" info={DEFINITIONS.daysInStage}>
          <Rows rows={salesStages.map((s) => [s.label, "", s.average === null ? "–" : `${Math.round(s.average)}d`])} />
          <p className="mt-3 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">Before the first call</p>
          <Rows muted rows={earlyStages.map((s) => [s.label, "", s.average === null ? "–" : `${Math.round(s.average)}d`])} />
        </Tile>

        <Tile label="Days to close" info={DEFINITIONS.daysToClose}>
          <Gauge
            value={speed.median}
            min={0} max={60} low={DAYS_TO_CLOSE_WINDOW[0]} high={DAYS_TO_CLOSE_WINDOW[1]}
            format={(n) => `${Math.round(n)}`} unit="days" label="Median days to close"
          />
          <p className="mt-1 text-center text-xs text-zinc-500 tabular-nums">
            Median{speed.average !== null && ` · average ${Math.round(speed.average)}`} · {speed.count} won
          </p>
        </Tile>
      </div>
    </section>
  );
}

// Shown apart in "Average days in each stage": not part of sales speed
const BEFORE_FIRST_CALL = ["target", "new_lead"];
const dealCount = (n: number) => `${n} ${n === 1 ? "deal" : "deals"}`;
type Row = [string, string, string];

function Tile({ label, info, children }: { label: string; info: string; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-sm shadow-zinc-200/40">
      <div className="mb-3 flex items-start justify-between gap-2">
        <h3 className="text-sm font-medium text-zinc-600">{label}</h3>
        <InfoTip text={info} />
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

/** A headline number: "$3.50M" with the "$" and "M" drawn smaller, like the brand's big figures. */
function Big({ n, small }: { n: number; small?: boolean }) {
  const p = moneyParts(n);
  return (
    <p className={`${small ? "text-3xl" : "text-4xl"} font-semibold tracking-tight tabular-nums text-zinc-900`} aria-label={moneyShort(n)}>
      <span aria-hidden>
        {p.sign}
        <span className="mr-0.5 align-[0.35em] text-[0.5em] font-medium text-zinc-500">$</span>
        {p.number}
        {p.unit && <span className="ml-0.5 text-[0.55em] font-medium text-zinc-500">{p.unit}</span>}
      </span>
    </p>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900">{value}</dd>
    </div>
  );
}

/** A thin bar showing how much of the goal is done. */
function Progress({ share, caption }: { share: number; caption: string }) {
  return (
    <div className="mt-3">
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, share * 100))}%`, background: "var(--chart-1)" }} />
      </div>
      <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">{caption}</p>
    </div>
  );
}

function Rows({ rows, muted }: { rows: Row[]; muted?: boolean }) {
  return (
    <dl className="divide-y divide-zinc-100 text-sm">
      {rows.map(([k, mid, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-3 py-1.5">
          <dt className={muted ? "text-zinc-400" : "text-zinc-600"}>{k}</dt>
          <dd className="flex items-baseline gap-3 tabular-nums">
            {mid && <span className="text-xs text-zinc-400">{mid}</span>}
            <span className={`min-w-[3.5rem] text-right font-medium ${muted ? "text-zinc-500" : "text-zinc-900"}`}>{v}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
