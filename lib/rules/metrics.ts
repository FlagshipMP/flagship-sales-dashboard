// The pipeline and speed metrics from the PRD's "Metrics and definitions".

import { daysBetween, monthsBefore } from "./time";

export type Stage = {
  key: string;
  label: string;
  sortOrder: number;
  isOpen: boolean;
  /** Win probability from HubSpot's pipeline settings, 0 to 1. */
  probability?: number | null;
};

export type Deal = {
  id: string;
  pipeline: "new_business" | "nurture";
  stage: string | null;
  amount: number | null;
  createdAt: Date | null;
  closeDate: Date | null;
  stageEnteredAt?: Date | null;
  clientType?: "new" | "returning" | "reactivated" | null;
};

export type StageVisit = { dealId: string; stage: string; enteredAt: Date; exitedAt: Date | null };

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const average = (xs: number[]) => (xs.length ? sum(xs) / xs.length : null);

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const isOpenNewBusiness = (d: Deal, open: Set<string>) =>
  d.pipeline === "new_business" && d.stage !== null && open.has(d.stage);

/** Sum of Amount on open New Business deals, Target through Negotiation. No Amount counts as $0. */
export function openPipeline(deals: Deal[], stages: Stage[]) {
  const open = new Set(stages.filter((s) => s.isOpen).map((s) => s.key));
  const inPipe = deals.filter((d) => isOpenNewBusiness(d, open));
  return {
    total: sum(inPipe.map((d) => d.amount ?? 0)),
    count: inPipe.length,
    missingAmount: inPipe.filter((d) => d.amount === null).length,
  };
}

/** Open New Business deals in each stage right now: count and total Amount. */
export function dealsByStage(deals: Deal[], stages: Stage[]) {
  return stages
    .filter((s) => s.isOpen)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => {
      const inStage = deals.filter((d) => d.pipeline === "new_business" && d.stage === s.key);
      return { key: s.key, label: s.label, count: inStage.length, total: sum(inStage.map((d) => d.amount ?? 0)) };
    });
}

export function nurtureCount(deals: Deal[]) {
  return deals.filter((d) => d.pipeline === "nurture").length;
}

const inLastSixMonths = (d: Date | null, today: Date): d is Date =>
  d !== null && d > monthsBefore(today, 6) && d <= today;

/**
 * Days from first entering Scoping (first call held) to Closed Won, for deals won
 * in the last 6 months. Time in Target and New Lead isn't counted. Deals that
 * never went through Scoping (add-ons, deals entered after they were won) are left out.
 */
export function daysToClose(deals: Deal[], visits: StageVisit[], today: Date) {
  const scopingStart = new Map<string, Date>();
  for (const v of visits) {
    if (v.stage !== "scoping") continue;
    const seen = scopingStart.get(v.dealId);
    if (!seen || v.enteredAt < seen) scopingStart.set(v.dealId, v.enteredAt);
  }
  const days = deals
    .filter((d) => d.pipeline === "new_business" && d.stage === "closed_won" && inLastSixMonths(d.closeDate, today))
    .flatMap((d) => {
      const start = scopingStart.get(d.id);
      return start && start <= d.closeDate! ? [daysBetween(start, d.closeDate!)] : [];
    });
  return { median: median(days), average: average(days), count: days.length };
}

/** Average time deals spent in each stage, for deals that left that stage in the last 6 months. */
export function averageDaysInStage(visits: StageVisit[], stages: Stage[], today: Date) {
  return stages
    .filter((s) => s.isOpen)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => {
      const days = visits
        .filter((v) => v.stage === s.key && inLastSixMonths(v.exitedAt, today))
        .map((v) => daysBetween(v.enteredAt, v.exitedAt!));
      return { key: s.key, label: s.label, average: average(days), count: days.length };
    });
}

/**
 * Of deals that reached Proposal and then closed in the last 6 months, the share
 * that closed won, by count of deals. The dollar win rate uses Amount instead.
 */
export function winRate(deals: Deal[], visits: StageVisit[], stages: Stage[], today: Date) {
  const proposal = stages.find((s) => s.key === "proposal");
  const fromProposal = new Set(stages.filter((s) => s.isOpen && proposal && s.sortOrder >= proposal.sortOrder).map((s) => s.key));
  const reached = new Set(visits.filter((v) => fromProposal.has(v.stage)).map((v) => v.dealId));
  const closed = deals.filter(
    (d) =>
      d.pipeline === "new_business" &&
      (d.stage === "closed_won" || d.stage === "closed_lost") &&
      reached.has(d.id) &&
      inLastSixMonths(d.closeDate, today),
  );
  const won = closed.filter((d) => d.stage === "closed_won");
  const dollarsAll = sum(closed.map((d) => d.amount ?? 0));
  const dollarsWon = sum(won.map((d) => d.amount ?? 0));
  return {
    won: won.length,
    lost: closed.length - won.length,
    rate: closed.length ? won.length / closed.length : null,
    dollarRate: dollarsAll ? dollarsWon / dollarsAll : null,
  };
}
