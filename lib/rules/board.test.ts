import { describe, expect, it } from "vitest";
import { checklist, isFigmaLink, missingWorkflowTasks, scheduledTasks, stageAge, staleness, type CardTask, type StageRule } from "./board";

const today = new Date("2027-04-15T15:00:00Z");
const ago = (days: number, hours = 0) => new Date(today.getTime() - (days * 24 + hours) * 3600_000);
const stage = (limitDays: number | null, staleAfterDays: number | null): StageRule => ({
  key: "x", label: "X", sortOrder: 1, isOpen: true, limitDays, staleAfterDays,
});

describe("days in current stage", () => {
  it("turns amber only after the limit has passed", () => {
    expect(stageAge(ago(7), stage(7, 5), today)).toEqual({ days: 7, overLimit: false });
    expect(stageAge(ago(8), stage(7, 5), today)).toEqual({ days: 8, overLimit: true });
  });
  it("never turns amber in Target (no limit)", () => {
    expect(stageAge(ago(90), stage(null, null), today).overLimit).toBe(false);
  });
  it("counts whole days", () => {
    expect(stageAge(ago(2, 20), stage(5, 5), today).days).toBe(2);
  });
});

describe("staleness", () => {
  it("is stale once days since client contact pass the stage's number", () => {
    expect(staleness(ago(3), null, stage(5, 3), today).stale).toBe(false);
    expect(staleness(ago(4), null, stage(5, 3), today).stale).toBe(true);
  });
  it("counts 3 days 18 hours as past a 3-day limit, though the card says 3 days", () => {
    expect(staleness(ago(3, 18), null, stage(5, 3), today)).toMatchObject({ days: 3, stale: true });
    expect(stageAge(ago(5, 2), stage(5, 3), today)).toEqual({ days: 5, overLimit: true });
  });
  it("is stale with no client contact at all, except in Target", () => {
    expect(staleness(null, null, stage(5, 3), today).stale).toBe(true);
    expect(staleness(null, null, stage(null, null), today).stale).toBe(false);
  });
  it("tells waiting on the client from waiting on Flagship", () => {
    expect(staleness(ago(4), ago(1), stage(5, 3), today).waitingOn).toBe("client");
    expect(staleness(ago(1), ago(4), stage(5, 3), today).waitingOn).toBe("flagship");
  });
});

describe("stage checklist", () => {
  const task = (order: number, done: boolean, dueAt: Date | null): CardTask => ({
    id: String(order), title: `Task ${order}`, order, dueRule: null, ownerName: "Morgan", ownerActive: true,
    dueAt, done, completedAt: done ? ago(1) : null,
  });

  it("counts done tasks and picks the first open one in SOP order", () => {
    const c = checklist([task(3, false, ago(-2)), task(1, true, ago(3)), task(2, false, ago(1))], today);
    expect(c.done).toBe(1);
    expect(c.total).toBe(3);
    expect(c.next?.title).toBe("Task 2");
    expect(c.next?.overdue).toBe(true);
  });

  it("marks an open task with no due date as waiting on the step before, not overdue", () => {
    const c = checklist([task(1, true, ago(3)), task(2, false, null)], today);
    expect(c.items[1]).toMatchObject({ overdue: false, waitingOn: "Task 1" });
  });
});

describe("Figma links", () => {
  it("accepts figma.com and rejects other sites", () => {
    expect(isFigmaLink("https://www.figma.com/deck/abc")).toBe(true);
    expect(isFigmaLink("https://flagship.agency/proposals/x")).toBe(false);
    expect(isFigmaLink("https://figma.com.evil.example/x")).toBe(false);
    expect(isFigmaLink(null)).toBe(false);
  });
});

describe("scheduled tasks", () => {
  const tpl = [{ id: 7, order: 4, title: "Follow up if no reply", dueRule: "3 days", createdAfterDays: 3 }];
  const entered = new Date("2026-12-14T15:00:00Z");
  it("shows a delayed task greyed out with the date HubSpot will create it", () => {
    const [s] = scheduledTasks(tpl, new Set(), entered, "Morgan", new Date("2026-12-15T15:00:00Z"));
    expect(s).toMatchObject({ title: "Follow up if no reply", scheduledFor: new Date("2026-12-17T15:00:00Z"), done: false });
  });
  it("drops it once HubSpot has created the task", () => {
    expect(scheduledTasks(tpl, new Set([7]), entered, "Morgan", new Date("2026-12-15T15:00:00Z"))).toEqual([]);
  });
  it("drops it a day after its date if HubSpot never created it (the workflow skipped it)", () => {
    expect(scheduledTasks(tpl, new Set(), entered, "Morgan", new Date("2026-12-18T14:00:00Z"))).toHaveLength(1);
    expect(scheduledTasks(tpl, new Set(), entered, "Morgan", new Date("2026-12-18T16:00:00Z"))).toEqual([]);
  });
  it("counts in the stage total but is never next, overdue or waiting", () => {
    const today = new Date("2026-12-15T15:00:00Z");
    const real = { id: "a", title: "Reply and book", order: 1, dueRule: null, ownerName: "Morgan", ownerActive: true, dueAt: null, done: true, completedAt: today };
    const list = checklist([real, ...scheduledTasks(tpl, new Set(), entered, "Morgan", today)], today);
    expect(list).toMatchObject({ done: 1, total: 2, next: null });
    expect(list.items[1]).toMatchObject({ overdue: false, waitingOn: null });
  });
});

describe("workflow tasks HubSpot never created", () => {
  const templates = [
    { id: 20, order: 1, title: "Confirm final terms", dueRule: "2 days", assignee: "meredith" },
    { id: 21, order: 2, title: "Draft contract and SOW in PandaDoc", dueRule: "2 days", assignee: "deal_owner" },
  ];
  const today = new Date("2026-12-18T15:00:00Z");
  it("lists the ones missing, with who owns them", () => {
    const missing = missingWorkflowTasks(templates, new Set([20]), new Date("2026-12-01T00:00:00Z"), "Morgan", today);
    expect(missing.map((t) => [t.title, t.ownerName, t.notCreated])).toEqual([["Draft contract and SOW in PandaDoc", "Morgan", true]]);
  });
  it("waits a couple of hours after the stage change for the workflow to run", () => {
    expect(missingWorkflowTasks(templates, new Set(), new Date("2026-12-18T14:00:00Z"), "Morgan", today)).toEqual([]);
  });
  it("doesn't make them the next task or count them overdue", () => {
    const missing = missingWorkflowTasks(templates, new Set(), new Date("2026-12-01T00:00:00Z"), "Morgan", today);
    const list = checklist(missing, today);
    expect([list.next, list.notCreated, list.total]).toEqual([null, 2, 2]);
  });
});
