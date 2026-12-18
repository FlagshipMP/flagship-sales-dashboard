import { describe, expect, it } from "vitest";
import {
  businessWindowEnd, byPerson, dealGaps, nextUp, overdueCounts, overdueTasks, type ActionTask, type GapInput,
} from "./actions";

// Thursday, April 15, 2027, 10:00am Central (the sample's "today")
const today = new Date("2027-04-15T15:00:00Z");
const people = [
  { slug: "meredith", name: "Meredith" },
  { slug: "fady", name: "Fady" },
  { slug: "morgan", name: "Morgan" },
];

let n = 0;
const task = (over: Partial<ActionTask>): ActionTask => ({
  id: `t${++n}`, dealId: "d", dealName: "Deal", title: "Task", ownerSlug: "morgan", ownerName: "Morgan",
  dueAt: null, waitingOn: null, ...over,
});

describe("Next up window (3 business days)", () => {
  it("runs from Thursday through Tuesday, skipping the weekend", () => {
    expect(businessWindowEnd(today).toISOString()).toBe("2027-04-21T05:00:00.000Z"); // midnight starting Wed Apr 21
  });
  it("from a Friday, runs through Wednesday", () => {
    expect(businessWindowEnd(new Date("2027-04-16T15:00:00Z")).toISOString()).toBe("2027-04-22T05:00:00.000Z");
  });
  it("crosses into the next month", () => {
    expect(businessWindowEnd(new Date("2027-04-29T15:00:00Z")).toISOString()).toBe("2027-05-05T05:00:00.000Z");
  });
  it("from a Saturday, counts Monday to Wednesday", () => {
    expect(businessWindowEnd(new Date("2027-04-17T15:00:00Z")).toISOString()).toBe("2027-04-22T05:00:00.000Z");
  });
});

describe("Overdue", () => {
  const tasks = [
    task({ title: "Two days late", dueAt: new Date("2027-04-13T15:00:00Z"), ownerSlug: "fady" }),
    task({ title: "Ten days late", dueAt: new Date("2027-04-05T15:00:00Z") }),
    task({ title: "Due an hour ago", dueAt: new Date("2027-04-15T14:00:00Z") }),
    task({ title: "Due tomorrow", dueAt: new Date("2027-04-16T22:00:00Z") }),
    task({ title: "No date yet" }),
  ];
  it("lists past-due tasks oldest first, with whole days overdue", () => {
    expect(overdueTasks(tasks, today).map((t) => [t.title, t.daysOverdue])).toEqual([
      ["Ten days late", 10],
      ["Two days late", 2],
      ["Due an hour ago", 0],
    ]);
  });
  it("counts per person", () => {
    expect(overdueCounts(tasks, today, people).map((p) => p.count)).toEqual([0, 1, 2]);
  });
  it("never counts a task with no due date", () => {
    expect(overdueTasks([task({})], today)).toEqual([]);
  });
});

describe("Next up", () => {
  const tasks = [
    task({ title: "Morgan Friday", dueAt: new Date("2027-04-16T22:00:00Z") }),
    task({ title: "Fady Tuesday", dueAt: new Date("2027-04-20T22:00:00Z"), ownerSlug: "fady" }),
    task({ title: "Fady later today", dueAt: new Date("2027-04-15T22:00:00Z"), ownerSlug: "fady" }),
    task({ title: "Wednesday is too far", dueAt: new Date("2027-04-21T15:00:00Z") }),
    task({ title: "Already overdue", dueAt: new Date("2027-04-14T15:00:00Z") }),
    task({ title: "Former staff", dueAt: new Date("2027-04-16T15:00:00Z"), ownerSlug: null, ownerName: "De'Laija" }),
  ];
  const { groups } = nextUp(tasks, today, people);
  it("groups by owner with Fady first", () => {
    expect(groups.map((g) => [g.name, g.tasks.map((t) => t.title)])).toEqual([
      ["Fady", ["Fady later today", "Fady Tuesday"]],
      ["Meredith", []],
      ["Morgan", ["Morgan Friday"]],
      ["No active owner", ["Former staff"]],
    ]);
  });
});

describe("By person", () => {
  it("puts overdue tasks at the top, then by due date, undated last", () => {
    const cols = byPerson(
      [
        task({ title: "Undated" }),
        task({ title: "Next week", dueAt: new Date("2027-04-22T15:00:00Z") }),
        task({ title: "Overdue", dueAt: new Date("2027-04-10T15:00:00Z") }),
        task({ title: "Tomorrow", dueAt: new Date("2027-04-16T15:00:00Z") }),
        task({ title: "Fady's", ownerSlug: "fady" }),
      ],
      today,
      people,
    );
    expect(cols.map((c) => [c.name, c.tasks.map((t) => t.title)])).toEqual([
      ["Meredith", []],
      ["Fady", ["Fady's"]],
      ["Morgan", ["Overdue", "Tomorrow", "Next week", "Undated"]],
    ]);
  });
});

describe("Gaps", () => {
  const ok: GapInput = {
    stageKey: "proposal", proposalOrLater: true, overLimit: false, leadSource: "Referral", amount: 100000,
    deckUrl: "https://www.figma.com/deck/abc", contractUrl: null, contractFound: false,
    hasIntroCall: true, hasPresentation: true, contactCount: 1, ownerlessTasks: [],
  };
  it("a complete Proposal deal has no gaps", () => {
    expect(dealGaps(ok)).toEqual([]);
  });
  it("flags each missing piece the SOP requires", () => {
    expect(dealGaps({ ...ok, leadSource: " ", amount: null, deckUrl: null, contactCount: 0 })).toEqual([
      "No lead source", "No Amount", "No proposal deck link", "No contact on the deal",
    ]);
  });
  it("flags a deck link that isn't Figma (Glow Pop's flagship.agency case)", () => {
    expect(dealGaps({ ...ok, deckUrl: "https://flagship.agency/proposals/glow-pop" })).toEqual([
      "Deck link isn't a Figma link (flagship.agency)",
    ]);
  });
  it("New Lead needs an intro call booked", () => {
    const lead = { ...ok, stageKey: "new_lead", proposalOrLater: false, amount: null, deckUrl: null, hasPresentation: false };
    expect(dealGaps({ ...lead, hasIntroCall: false })).toEqual(["No intro discovery call booked"]);
    expect(dealGaps(lead)).toEqual([]);
  });
  it("Scoping needs the presentation booked by the end of the stage", () => {
    const scoping = { ...ok, stageKey: "scoping", proposalOrLater: false, amount: null, deckUrl: null, hasPresentation: false };
    expect(dealGaps(scoping)).toEqual([]);
    expect(dealGaps({ ...scoping, overLimit: true })).toEqual(["No proposal presentation booked, and Scoping is past its limit"]);
  });
  it("Negotiation needs a contract link, and says when PandaDoc found one", () => {
    const neg = { ...ok, stageKey: "negotiation" };
    expect(dealGaps(neg)).toEqual(["No contract link"]);
    expect(dealGaps({ ...neg, contractFound: true })).toEqual(["No contract link (a PandaDoc contract was found: add its link)"]);
    expect(dealGaps({ ...neg, contractUrl: "https://app.pandadoc.com/a/#/documents/x" })).toEqual([]);
  });
  it("lists tasks with no active owner", () => {
    expect(dealGaps({ ...ok, ownerlessTasks: [{ title: "Draft contract", ownerName: "De'Laija" }] })).toEqual([
      "No active owner for “Draft contract” (De'Laija)",
    ]);
  });
});

describe("to-do groups", () => {
  it("sorts tasks into overdue, today, this week, later and no date", async () => {
    const { todoGroups } = await import("./actions");
    const now = new Date("2026-12-18T15:00:00-06:00"); // Fri 3pm Central
    const task = (id: string, due: string | null) => ({
      id, dealId: "d", dealName: id, title: id, ownerSlug: "morgan", ownerName: "Morgan",
      dueAt: due ? new Date(due) : null, waitingOn: null,
    });
    const g = todoGroups([
      task("late", "2026-12-18T09:00:00-06:00"),
      task("tonight", "2026-12-18T23:00:00-06:00"),
      task("monday", "2026-12-21T09:00:00-06:00"),
      task("next-month", "2027-01-15T09:00:00-06:00"),
      task("undated", null),
    ], now);
    expect([g.overdue, g.today, g.week, g.later, g.noDate].map((l) => l.map((t) => t.id)))
      .toEqual([["late"], ["tonight"], ["monday"], ["next-month"], ["undated"]]);
  });
});
