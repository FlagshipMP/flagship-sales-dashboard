import { describe, expect, it } from "vitest";
import { buildPacing, type WonDeal } from "./pacing";

// Times written with their Central offset, so the tests read like the calendar.
const at = (iso: string) => new Date(iso);
const won = (amount: number | null, closeDate: string, clientType: WonDeal["clientType"] = "new"): WonDeal => ({
  amount, closeDate: at(closeDate), clientType,
});
const GOAL = 4_700_000;

describe("rolling monthly target", () => {
  it("matches the PRD example: January closes at $300k, February–December become $400k", () => {
    const p = buildPacing({
      goal: GOAL, year: 2027, today: at("2027-02-10T12:00:00-06:00"),
      wonDeals: [won(300_000, "2027-01-20T12:00:00-06:00")], locks: [],
    });
    expect(p.months[0]).toMatchObject({ label: "Jan", status: "closed", actual: 300_000, target: 391_666.67 });
    expect(p.months[1]).toMatchObject({ label: "Feb", status: "current", target: 400_000 });
    expect(p.months.slice(1).every((m) => m.target === 400_000)).toBe(true);
    expect(p.months.slice(2).every((m) => m.status === "future")).toBe(true);
  });

  it("starts at an even $391,667 a month before anything closes", () => {
    const p = buildPacing({ goal: GOAL, year: 2027, today: at("2027-01-05T09:00:00-06:00"), wonDeals: [], locks: [] });
    expect(p.months.every((m) => m.target === 391_666.67)).toBe(true);
  });

  it("keeps a closed month's locked numbers, and notes when deals changed since", () => {
    const p = buildPacing({
      goal: GOAL, year: 2027, today: at("2027-02-10T12:00:00-06:00"),
      wonDeals: [won(350_000, "2027-01-20T12:00:00-06:00")],
      locks: [{ month: "2027-01", actual: 300_000, target: 391_666.67 }],
    });
    expect(p.months[0]).toMatchObject({ actual: 300_000, target: 391_666.67, changedSinceClose: 350_000 });
    expect(p.months[1].target).toBe(400_000);
    expect(p.ytd).toBe(300_000);
  });

  it("puts a deal closed at 11:30pm Central on Jan 31 in January", () => {
    const p = buildPacing({
      goal: GOAL, year: 2027, today: at("2027-02-10T12:00:00-06:00"),
      wonDeals: [won(100_000, "2027-01-31T23:30:00-06:00")], locks: [],
    });
    expect(p.months[0].actual).toBe(100_000);
    expect(p.months[1].actual).toBe(0);
  });

  it("shows $0 targets and 'goal met' once the goal is reached", () => {
    const p = buildPacing({
      goal: GOAL, year: 2027, today: at("2027-11-10T12:00:00-06:00"),
      wonDeals: [won(5_000_000, "2027-06-15T12:00:00-05:00")], locks: [],
    });
    expect(p.goalMet).toBe(true);
    expect(p.stillNeeded).toBe(0);
    expect(p.current?.target).toBe(0);
  });

  it("ignores deals dated after today and counts no Amount as $0", () => {
    const p = buildPacing({
      goal: GOAL, year: 2027, today: at("2027-02-10T12:00:00-06:00"),
      wonDeals: [won(80_000, "2027-02-20T12:00:00-06:00"), won(null, "2027-02-01T12:00:00-06:00")], locks: [],
    });
    expect(p.months[1].actual).toBe(0);
  });
});

describe("new vs returning split", () => {
  it("counts Reactivated as Returning, and both toward the goal", () => {
    const p = buildPacing({
      goal: GOAL, year: 2027, today: at("2027-02-10T12:00:00-06:00"),
      wonDeals: [
        won(100_000, "2027-01-10T12:00:00-06:00", "new"),
        won(50_000, "2027-01-11T12:00:00-06:00", "returning"),
        won(25_000, "2027-01-12T12:00:00-06:00", "reactivated"),
      ],
      locks: [],
    });
    expect(p.ytdNew).toBe(100_000);
    expect(p.ytdReturning).toBe(75_000);
    expect(p.ytd).toBe(175_000);
  });
});

describe("the sample data (today = Apr 15, 2027, 10:00 Central)", () => {
  const today = at("2027-04-15T10:00:00-05:00");
  const wonDeals = [
    won(180_000, "2027-01-12T15:00:00-06:00"), won(120_000, "2027-01-26T11:00:00-06:00", "returning"),
    won(200_000, "2027-02-05T14:00:00-06:00"), won(150_000, "2027-02-18T16:00:00-06:00", "returning"),
    won(100_000, "2027-02-24T12:00:00-06:00"), won(190_000, "2027-03-10T15:00:00-06:00"),
    won(120_000, "2027-03-29T11:00:00-05:00", "reactivated"), won(150_000, "2027-04-06T15:00:00-05:00"),
    won(90_000, "2026-11-18T14:00:00-06:00"), won(140_000, "2026-12-09T11:00:00-06:00", "returning"),
  ];
  const locks = [
    { month: "2027-01", actual: 300_000, target: 391_666.67 },
    { month: "2027-02", actual: 450_000, target: 400_000 },
    { month: "2027-03", actual: 310_000, target: 395_000 },
  ];
  const p = buildPacing({ goal: GOAL, year: 2027, today, wonDeals, locks });

  it("adds up the year to date and what's still needed", () => {
    expect(p.ytd).toBe(1_210_000); // 300 + 450 + 310 + 150 (2026 deals don't count)
    expect(p.stillNeeded).toBe(3_490_000);
  });

  it("sets April onward to (4.7M − 1.06M) ÷ 9", () => {
    expect(p.current).toMatchObject({ label: "Apr", target: 404_444.44, actual: 150_000, remaining: 254_444.44 });
    expect(p.months[11].target).toBe(404_444.44);
  });

  it("counts goal to date as closed months' targets plus the share of April gone by", () => {
    // Apr 1 00:00 → Apr 15 10:00 Central is 14 days 10 hours of April's 30 days.
    const expected = 391_666.67 + 400_000 + 395_000 + 404_444.44 * ((14 + 10 / 24) / 30);
    expect(p.goalToDate).toBeCloseTo(expected, 1);
  });
});

describe("hand-set monthly targets", () => {
  it("uses each month's own target instead of the rolling split", () => {
    const manual = [100_000, 200_000, 300_000, 400_000, 400_000, 400_000, 400_000, 400_000, 400_000, 500_000, 500_000, 700_000];
    const p = buildPacing({
      goal: GOAL, year: 2027, today: at("2027-03-16T12:00:00-05:00"),
      wonDeals: [won(50_000, "2027-01-20T12:00:00-06:00")], locks: [], manualTargets: manual,
    });
    expect(p.months.map((m) => m.target)).toEqual(manual);
    expect(p.current).toMatchObject({ label: "Mar", target: 300_000 });
    // Jan and Feb in full, plus about half of March
    expect(p.goalToDate).toBeGreaterThan(300_000 + 140_000);
    expect(p.goalToDate).toBeLessThan(300_000 + 160_000);
  });
});
