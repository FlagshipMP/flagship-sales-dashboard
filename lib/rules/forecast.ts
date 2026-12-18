// Weighted pipeline, forecast by month, and the new vs. returning split, from
// the PRD's "Weighted pipeline and forecast" and "Metrics and definitions".

import type { Deal, Stage, StageVisit } from "./metrics";
import { centralMidnight, daysBetween, monthKey, monthsBefore } from "./time";

const DAY_MS = 24 * 60 * 60 * 1000;
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * The stages whose deals count in the forecast (pacing card and monthly chart).
 * Negotiation only (Meredith, Dec 18 2026): earlier stages are too uncertain.
 */
export const FORECAST_STAGES = ["negotiation"] as const;

const openStages = (stages: Stage[]) => stages.filter((s) => s.isOpen).sort((a, b) => a.sortOrder - b.sortOrder);
const isOpenNewBusiness = (d: Deal, open: Set<string>) =>
  d.pipeline === "new_business" && d.stage !== null && open.has(d.stage);
const isReturning = (d: Deal) => d.clientType === "returning" || d.clientType === "reactivated";

/** Amount × the stage's probability in HubSpot, summed across open New Business deals. */
export function weightedPipeline(deals: Deal[], stages: Stage[]) {
  const prob = new Map(stages.map((s) => [s.key, s.probability ?? 0]));
  const open = new Set(openStages(stages).map((s) => s.key));
  return cents(sum(deals.filter((d) => isOpenNewBusiness(d, open)).map((d) => (d.amount ?? 0) * prob.get(d.stage!)!)));
}

/**
 * For each open stage: the average days from entering that stage to Closed Won,
 * for New Business deals won in the last 6 months. A deal that entered a stage
 * more than once counts from its last entry before it was won.
 */
export function daysFromStageToWon(deals: Deal[], visits: StageVisit[], stages: Stage[], today: Date) {
  const since = monthsBefore(today, 6);
  const won = new Map(
    deals
      .filter((d) => d.pipeline === "new_business" && d.stage === "closed_won" && d.closeDate && d.closeDate > since && d.closeDate <= today)
      .map((d) => [d.id, d.closeDate!]),
  );
  // Last entry into each stage, per won deal, on or before its close date
  const lastEntry = new Map<string, Date>();
  for (const v of visits) {
    const close = won.get(v.dealId);
    if (!close || v.enteredAt > close) continue;
    const k = `${v.dealId}|${v.stage}`;
    const seen = lastEntry.get(k);
    if (!seen || v.enteredAt > seen) lastEntry.set(k, v.enteredAt);
  }
  return openStages(stages).map((s) => {
    const days = [...won].flatMap(([id, close]) => {
      const entered = lastEntry.get(`${id}|${s.key}`);
      return entered ? [daysBetween(entered, close)] : [];
    });
    return { key: s.key, label: s.label, average: days.length ? sum(days) / days.length : null, count: days.length };
  });
}

export type ForecastDeal = {
  id: string;
  stage: string;
  weighted: number;
  /** Close date in HubSpot if set, otherwise the estimate. */
  estimatedClose: Date;
  fromHubSpot: boolean;
  /** "YYYY-MM": the estimate, or this month when the estimate has already passed. */
  month: string;
};

/**
 * Places each open deal's weighted value in its estimated close month:
 * the date it entered its current stage plus the average days from that stage
 * to Closed Won. HubSpot's close date is used instead when one is set. An
 * estimate that has already passed counts in the current month. A stage with
 * no won deals to learn from borrows the next later stage's average.
 */
export function forecast(deals: Deal[], visits: StageVisit[], stages: Stage[], today: Date, year: number) {
  const prob = new Map(stages.map((s) => [s.key, s.probability ?? 0]));
  const speed = daysFromStageToWon(deals, visits, stages, today);
  const avgFor = new Map<string, number>();
  let later = 0; // nothing later to borrow from: assume it closes now
  for (let i = speed.length - 1; i >= 0; i--) {
    if (speed[i].average !== null) later = speed[i].average!;
    avgFor.set(speed[i].key, later);
  }

  const open = new Set(openStages(stages).map((s) => s.key));
  const thisMonth = monthKey(today);
  const list: ForecastDeal[] = deals
    .filter((d) => isOpenNewBusiness(d, open) && (FORECAST_STAGES as readonly string[]).includes(d.stage!))
    .map((d) => {
      const fromHubSpot = d.closeDate !== null;
      const entered = d.stageEnteredAt ?? today;
      const estimatedClose = fromHubSpot ? d.closeDate! : new Date(entered.getTime() + avgFor.get(d.stage!)! * DAY_MS);
      const m = monthKey(estimatedClose);
      return {
        id: d.id, stage: d.stage!, weighted: cents((d.amount ?? 0) * prob.get(d.stage!)!),
        estimatedClose, fromHubSpot, month: m < thisMonth ? thisMonth : m,
      };
    });

  const byMonth: Record<string, number> = {};
  for (const f of list) if (f.month.startsWith(`${year}-`)) byMonth[f.month] = cents((byMonth[f.month] ?? 0) + f.weighted);
  const after = list.filter((f) => f.month > `${year}-12`);
  return {
    deals: list,
    byMonth,
    inYear: cents(sum(Object.values(byMonth))),
    afterYear: { count: after.length, weighted: cents(sum(after.map((f) => f.weighted))) },
  };
}

/** Open New Business pipeline split by client type. Reactivated counts as returning. */
export function pipelineByClientType(deals: Deal[], stages: Stage[]) {
  const open = new Set(openStages(stages).map((s) => s.key));
  const inPipe = deals.filter((d) => isOpenNewBusiness(d, open));
  const part = (list: Deal[]) => ({ count: list.length, total: cents(sum(list.map((d) => d.amount ?? 0))) });
  return {
    new: part(inPipe.filter((d) => d.clientType === "new")),
    returning: part(inPipe.filter(isReturning)),
    notSet: part(inPipe.filter((d) => !d.clientType)),
  };
}

/** Contracted revenue from returning clients in a year, with a count of their SOWs (Closed Won deals). */
export function returningRevenue(deals: Deal[], year: number, today: Date) {
  const start = centralMidnight(year, 1);
  const end = centralMidnight(year + 1, 1);
  const won = deals.filter(
    (d) =>
      d.pipeline === "new_business" && d.stage === "closed_won" && isReturning(d) &&
      d.closeDate && d.closeDate >= start && d.closeDate < end && d.closeDate <= today,
  );
  return { total: cents(sum(won.map((d) => d.amount ?? 0))), sows: won.length };
}
