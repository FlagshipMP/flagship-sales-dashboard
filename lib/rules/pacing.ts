// Revenue by month and pacing to the yearly goal.
//
// Rolling target (PRD): the goal starts spread evenly over 12 months. When a
// month closes its actual is locked, and the rest of the goal is spread over
// the months left, this month included:
//   target = (goal − revenue in closed months) ÷ months left
// If the goal is already met, open months show $0 (decision default).
// A year can instead use hand-set monthly targets from the settings page.

import { centralMidnight, centralParts, monthKey, monthLabel } from "./time";

export type ClientType = "new" | "returning" | "reactivated" | null;

export type WonDeal = {
  amount: number | null;
  closeDate: Date;
  clientType: ClientType;
};

/** A month that closed, with the numbers locked at the time. Month is "YYYY-MM". */
export type MonthLock = { month: string; actual: number; target: number };

export type MonthStatus = "closed" | "current" | "future";

export type PacingMonth = {
  key: string; // "2027-04"
  label: string; // "Apr"
  status: MonthStatus;
  target: number;
  actual: number; // locked for closed months, live otherwise
  actualNew: number; // live split; Reactivated counts as Returning
  actualReturning: number;
  /** Closed months only: today's total when deals have changed since the month locked. */
  changedSinceClose: number | null;
};

export type Pacing = {
  goal: number;
  year: number;
  months: PacingMonth[];
  ytd: number;
  ytdNew: number;
  ytdReturning: number;
  /** Closed months' targets plus the share of this month's target for the days gone by. */
  goalToDate: number;
  stillNeeded: number;
  goalMet: boolean;
  current: { label: string; target: number; actual: number; remaining: number } | null;
};

const cents = (n: number) => Math.round(n * 100) / 100;
const isReturning = (t: ClientType) => t === "returning" || t === "reactivated";

export function buildPacing(input: {
  goal: number;
  year: number;
  today: Date;
  wonDeals: WonDeal[];
  locks: MonthLock[];
  /** Hand-set targets, Jan to Dec, from the settings page. Replaces the rolling split. */
  manualTargets?: number[] | null;
}): Pacing {
  const manual = input.manualTargets && input.manualTargets.length === 12 ? input.manualTargets : null;
  const { goal, year, today } = input;
  const t = centralParts(today);
  // Index of the current month in the goal year: −1 before the year starts, 12 after it ends.
  const currentIndex = t.year < year ? -1 : t.year > year ? 12 : t.month - 1;

  // Live revenue by month. Deals dated after "today" don't count yet.
  const live = new Map<string, { total: number; new: number; returning: number }>();
  for (const d of input.wonDeals) {
    if (d.closeDate > today) continue;
    const key = monthKey(d.closeDate);
    const m = live.get(key) ?? { total: 0, new: 0, returning: 0 };
    const amount = d.amount ?? 0;
    m.total += amount;
    if (isReturning(d.clientType)) m.returning += amount;
    else m.new += amount;
    live.set(key, m);
  }
  const locks = new Map(input.locks.map((l) => [l.month, l]));

  const months: PacingMonth[] = [];
  let closedSum = 0;
  let closedTargets = 0;
  let openTarget = 0;

  for (let i = 0; i < 12; i++) {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    const l = live.get(key) ?? { total: 0, new: 0, returning: 0 };
    const status: MonthStatus = i < currentIndex ? "closed" : i === currentIndex ? "current" : "future";

    if (status === "closed") {
      const lock = locks.get(key);
      const target = lock ? lock.target : manual ? manual[i] : cents(Math.max(0, (goal - closedSum) / (12 - i)));
      const actual = lock ? lock.actual : cents(l.total);
      months.push({
        key, label: monthLabel(i + 1), status, target, actual,
        actualNew: cents(l.new), actualReturning: cents(l.returning),
        changedSinceClose: lock && cents(l.total) !== lock.actual ? cents(l.total) : null,
      });
      closedSum += actual;
      closedTargets += target;
    } else {
      if (manual) openTarget = manual[i];
      else if (i === Math.max(currentIndex, 0)) openTarget = cents(Math.max(0, (goal - closedSum) / (12 - i)));
      months.push({
        key, label: monthLabel(i + 1), status, target: openTarget, actual: cents(l.total),
        actualNew: cents(l.new), actualReturning: cents(l.returning), changedSinceClose: null,
      });
    }
  }

  const counted = months.filter((m) => m.status !== "future");
  const ytd = cents(counted.reduce((s, m) => s + m.actual, 0));
  const ytdNew = cents(counted.reduce((s, m) => s + m.actualNew, 0));
  const ytdReturning = cents(counted.reduce((s, m) => s + m.actualReturning, 0));

  let goalToDate = closedTargets;
  let current: Pacing["current"] = null;
  if (currentIndex >= 0 && currentIndex < 12) {
    const m = months[currentIndex];
    const start = centralMidnight(year, currentIndex + 1);
    const end = centralMidnight(year, currentIndex + 2);
    const share = (today.getTime() - start.getTime()) / (end.getTime() - start.getTime());
    goalToDate += m.target * share;
    current = { label: m.label, target: m.target, actual: m.actual, remaining: cents(Math.max(0, m.target - m.actual)) };
  }

  return {
    goal, year, months, ytd, ytdNew, ytdReturning,
    goalToDate: cents(goalToDate),
    stillNeeded: cents(Math.max(0, goal - ytd)),
    goalMet: ytd >= goal,
    current,
  };
}
