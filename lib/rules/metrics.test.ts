import { describe, expect, it } from "vitest";
import {
  averageDaysInStage, dealsByStage, daysToClose, median, openPipeline, winRate,
  type Deal, type Stage, type StageVisit,
} from "./metrics";

const stages: Stage[] = [
  { key: "target", label: "Target", sortOrder: 1, isOpen: true },
  { key: "new_lead", label: "New Lead", sortOrder: 2, isOpen: true },
  { key: "scoping", label: "Scoping", sortOrder: 3, isOpen: true },
  { key: "proposal", label: "Proposal", sortOrder: 4, isOpen: true },
  { key: "negotiation", label: "Negotiation", sortOrder: 5, isOpen: true },
  { key: "closed_won", label: "Closed Won", sortOrder: 6, isOpen: false },
  { key: "closed_lost", label: "Closed Lost", sortOrder: 7, isOpen: false },
];
const today = new Date("2027-04-15T15:00:00Z");
const d = (id: string, stage: string | null, amount: number | null, created?: string, close?: string, pipeline: Deal["pipeline"] = "new_business"): Deal => ({
  id, pipeline, stage, amount, createdAt: created ? new Date(created) : null, closeDate: close ? new Date(close) : null,
});
const visit = (dealId: string, stage: string, entered: string, exited: string | null): StageVisit => ({
  dealId, stage, enteredAt: new Date(entered), exitedAt: exited ? new Date(exited) : null,
});

describe("median", () => {
  it("handles odd, even and empty lists", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("open pipeline and deals per stage", () => {
  const deals = [
    d("a", "target", null), d("b", "proposal", 100_000), d("c", "proposal", null),
    d("e", "negotiation", 50_000), d("f", "closed_won", 999_000), d("g", null, 70_000, undefined, undefined, "nurture"),
  ];
  it("sums open New Business deals only, with no Amount as $0", () => {
    expect(openPipeline(deals, stages)).toEqual({ total: 150_000, count: 4, missingAmount: 2 });
  });
  it("lists every open stage in order, including empty ones", () => {
    expect(dealsByStage(deals, stages).map((s) => [s.key, s.count, s.total])).toEqual([
      ["target", 1, 0], ["new_lead", 0, 0], ["scoping", 0, 0], ["proposal", 2, 100_000], ["negotiation", 1, 50_000],
    ]);
  });
});

describe("days to close", () => {
  it("counts from first entering Scoping to Closed Won, for deals won in the last 6 months", () => {
    const deals = [
      d("a", "closed_won", 1, "2026-12-01T00:00:00Z", "2027-01-11T00:00:00Z"), // created long before: Target/New Lead not counted
      d("b", "closed_won", 1, "2027-01-01T00:00:00Z", "2027-01-31T00:00:00Z"),
      d("c", "closed_won", 1, "2027-02-01T00:00:00Z", "2027-02-21T00:00:00Z"),
      d("addon", "closed_won", 1, "2027-03-01T00:00:00Z", "2027-03-01T00:00:00Z"), // never in Scoping: left out
      d("backfilled", "closed_won", 1, "2027-03-10T00:00:00Z", "2027-02-01T00:00:00Z"), // entered after it was won
      d("old", "closed_won", 1, "2026-01-01T00:00:00Z", "2026-09-01T00:00:00Z"), // too old
      d("lost", "closed_lost", 1, "2027-01-01T00:00:00Z", "2027-03-01T00:00:00Z"),
    ];
    const visits = [
      visit("a", "new_lead", "2026-12-01T00:00:00Z", "2027-01-01T00:00:00Z"),
      visit("a", "scoping", "2027-01-01T00:00:00Z", "2027-01-05T00:00:00Z"), // 10 days
      visit("b", "scoping", "2027-01-01T00:00:00Z", "2027-01-10T00:00:00Z"), // 30 days
      visit("b", "scoping", "2027-01-20T00:00:00Z", "2027-01-25T00:00:00Z"), // back in Scoping: first entry counts
      visit("c", "scoping", "2027-02-01T00:00:00Z", "2027-02-02T00:00:00Z"), // 20 days
      visit("backfilled", "scoping", "2027-03-10T00:00:00Z", "2027-03-10T00:00:00Z"),
      visit("old", "scoping", "2026-01-01T00:00:00Z", "2026-02-01T00:00:00Z"),
    ];
    expect(daysToClose(deals, visits, today)).toEqual({ median: 20, average: 20, count: 3 });
  });
});

describe("average days in each stage", () => {
  it("averages stage visits that ended in the last 6 months", () => {
    const visits = [
      visit("a", "scoping", "2027-03-01T00:00:00Z", "2027-03-05T00:00:00Z"),
      visit("b", "scoping", "2027-03-01T00:00:00Z", "2027-03-07T00:00:00Z"),
      visit("c", "scoping", "2027-03-01T00:00:00Z", null), // still there
      visit("d", "scoping", "2026-01-01T00:00:00Z", "2026-02-01T00:00:00Z"), // too old
    ];
    const scoping = averageDaysInStage(visits, stages, today).find((s) => s.key === "scoping");
    expect(scoping).toMatchObject({ average: 5, count: 2 });
  });
});

describe("win rate, Proposal to Closed Won", () => {
  it("counts only deals that reached Proposal, by count and by dollars", () => {
    const deals = [
      d("w1", "closed_won", 300_000, undefined, "2027-03-01T00:00:00Z"),
      d("l1", "closed_lost", 100_000, undefined, "2027-03-02T00:00:00Z"),
      d("l2", "closed_lost", 500_000, undefined, "2027-03-03T00:00:00Z"), // lost in Scoping: not counted
      d("old", "closed_won", 900_000, undefined, "2026-06-01T00:00:00Z"), // too old
    ];
    const visits = [
      visit("w1", "negotiation", "2027-02-01T00:00:00Z", "2027-03-01T00:00:00Z"),
      visit("l1", "proposal", "2027-02-01T00:00:00Z", "2027-03-02T00:00:00Z"),
      visit("l2", "scoping", "2027-02-01T00:00:00Z", "2027-03-03T00:00:00Z"),
      visit("old", "proposal", "2026-05-01T00:00:00Z", "2026-06-01T00:00:00Z"),
    ];
    expect(winRate(deals, visits, stages, today)).toEqual({ won: 1, lost: 1, rate: 0.5, dollarRate: 0.75 });
  });
});
