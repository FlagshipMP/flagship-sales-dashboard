import { describe, expect, it } from "vitest";
import {
  daysFromStageToWon, forecast, pipelineByClientType, returningRevenue, weightedPipeline,
} from "./forecast";
import type { Deal, Stage, StageVisit } from "./metrics";

const stages: Stage[] = [
  { key: "target", label: "Target", sortOrder: 1, isOpen: true, probability: 0.01 },
  { key: "new_lead", label: "New Lead", sortOrder: 2, isOpen: true, probability: 0.1 },
  { key: "scoping", label: "Scoping", sortOrder: 3, isOpen: true, probability: 0.4 },
  { key: "proposal", label: "Proposal", sortOrder: 4, isOpen: true, probability: 0.6 },
  { key: "negotiation", label: "Negotiation", sortOrder: 5, isOpen: true, probability: 0.8 },
  { key: "closed_won", label: "Closed Won", sortOrder: 6, isOpen: false, probability: 1 },
  { key: "closed_lost", label: "Closed Lost", sortOrder: 7, isOpen: false, probability: 0 },
];
const today = new Date("2027-04-15T15:00:00Z");
const deal = (id: string, stage: string, amount: number | null, extra: Partial<Deal> = {}): Deal => ({
  id, pipeline: "new_business", stage, amount, createdAt: null, closeDate: null, ...extra,
});
const visit = (dealId: string, stage: string, entered: string, exited: string | null = null): StageVisit => ({
  dealId, stage, enteredAt: new Date(entered), exitedAt: exited ? new Date(exited) : null,
});

describe("weighted pipeline", () => {
  it("multiplies Amount by the stage probability, open New Business deals only", () => {
    const deals = [
      deal("a", "proposal", 100_000), deal("b", "negotiation", 50_000), deal("c", "target", null),
      deal("d", "closed_won", 900_000), { ...deal("e", "proposal", 70_000), pipeline: "nurture" as const },
    ];
    expect(weightedPipeline(deals, stages)).toBe(60_000 + 40_000);
  });
});

describe("days from each stage to Closed Won", () => {
  const won = [
    deal("w1", "closed_won", 1, { closeDate: new Date("2027-04-01T15:00:00Z") }),
    deal("w2", "closed_won", 1, { closeDate: new Date("2027-03-01T15:00:00Z") }),
    deal("old", "closed_won", 1, { closeDate: new Date("2026-08-01T15:00:00Z") }), // more than 6 months ago
  ];
  const visits = [
    visit("w1", "proposal", "2027-02-20T15:00:00Z"),
    visit("w1", "negotiation", "2027-03-02T15:00:00Z"), // 30 days before close
    visit("w1", "proposal", "2027-03-12T15:00:00Z"), // went back: last entry counts (20 days)
    visit("w2", "negotiation", "2027-02-19T15:00:00Z"), // 10 days
    visit("old", "negotiation", "2026-07-01T15:00:00Z"),
  ];
  it("averages from the last entry before the deal was won", () => {
    const r = daysFromStageToWon(won, visits, stages, today);
    expect(r.find((s) => s.key === "negotiation")).toMatchObject({ average: 20, count: 2 });
    expect(r.find((s) => s.key === "proposal")).toMatchObject({ average: 20, count: 1 });
    expect(r.find((s) => s.key === "scoping")).toMatchObject({ average: null, count: 0 });
  });

  it("places weighted value in the estimated close month", () => {
    const open = [
      // Negotiation entered Apr 1 + 20 days = Apr 21
      deal("n", "negotiation", 100_000, { stageEnteredAt: new Date("2027-04-01T15:00:00Z") }),
      // Proposal entered May 20 + 20 days = Jun 9
      deal("p", "proposal", 50_000, { stageEnteredAt: new Date("2027-05-20T15:00:00Z") }),
      // Scoping has no won deals: borrows Proposal's 20 days. Jan 1 + 20 = Jan 21: past, so this month
      deal("s", "scoping", 10_000, { stageEnteredAt: new Date("2027-01-01T15:00:00Z") }),
      // A close date set in HubSpot wins over the estimate
      deal("h", "negotiation", 10_000, { stageEnteredAt: new Date("2027-04-01T15:00:00Z"), closeDate: new Date("2027-09-10T15:00:00Z") }),
      // Lands next year: not counted this year
      deal("x", "negotiation", 20_000, { stageEnteredAt: new Date("2027-12-25T15:00:00Z") }),
    ];
    const f = forecast([...won, ...open], visits, stages, today, 2027);
    // Only Negotiation deals are forecast: "p" (Proposal) and "s" (Scoping) are left out
    expect(f.byMonth).toEqual({ "2027-04": 80_000, "2027-09": 8_000 });
    expect(f.inYear).toBe(88_000);
    expect(f.deals.map((d) => d.id).sort()).toEqual(["h", "n", "x"]);
    expect(f.afterYear).toEqual({ count: 1, weighted: 16_000 });
    expect(f.deals.find((d) => d.id === "h")?.fromHubSpot).toBe(true);
  });
});

describe("new vs. returning", () => {
  const deals = [
    deal("a", "proposal", 100_000, { clientType: "new" }),
    deal("b", "scoping", 40_000, { clientType: "returning" }),
    deal("c", "new_lead", 10_000, { clientType: "reactivated" }),
    deal("d", "target", null, { clientType: null }),
    deal("w1", "closed_won", 30_000, { clientType: "returning", closeDate: new Date("2027-02-01T15:00:00Z") }),
    deal("w2", "closed_won", 20_000, { clientType: "reactivated", closeDate: new Date("2027-04-01T15:00:00Z") }),
    deal("w3", "closed_won", 99_000, { clientType: "returning", closeDate: new Date("2026-12-20T15:00:00Z") }), // last year
    deal("w4", "closed_won", 50_000, { clientType: "new", closeDate: new Date("2027-03-01T15:00:00Z") }),
  ];
  it("splits open pipeline, with Reactivated as returning", () => {
    expect(pipelineByClientType(deals, stages)).toEqual({
      new: { count: 1, total: 100_000 },
      returning: { count: 2, total: 50_000 },
      notSet: { count: 1, total: 0 },
    });
  });
  it("sums returning-client revenue this year and counts the SOWs", () => {
    expect(returningRevenue(deals, 2027, today)).toEqual({ total: 50_000, sows: 2 });
  });
});
