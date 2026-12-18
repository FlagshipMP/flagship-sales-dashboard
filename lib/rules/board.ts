// What each pipeline card shows: days in stage (amber past the limit),
// days since the client was last heard from (red when stale), and progress
// on the stage's tasks. Days are calendar days. Cards show whole days, but a
// limit counts as passed as soon as the time goes over it.

import { daysBetween } from "./time";

export type StageRule = {
  key: string;
  label: string;
  sortOrder: number;
  isOpen: boolean;
  limitDays: number | null; // card turns amber after this; null = no limit (Target)
  staleAfterDays: number | null; // null = never stale (Target)
};

/** Whole days from a moment to today (0 on the same day it happened). */
export function wholeDays(from: Date, today: Date) {
  return Math.max(0, Math.floor(daysBetween(from, today)));
}

/** Days in the current stage, and whether that's past the stage limit. */
export function stageAge(enteredAt: Date | null, stage: StageRule, today: Date) {
  if (!enteredAt) return { days: null, overLimit: false };
  // Amber as soon as the time in stage passes the limit (3 days 1 hour is past a 3-day limit)
  return {
    days: wholeDays(enteredAt, today),
    overLimit: stage.limitDays !== null && daysBetween(enteredAt, today) > stage.limitDays,
  };
}

/**
 * Days since Flagship last heard from the client, and whether that's stale.
 * "Waiting on" tells a deal waiting on the client (we reached out since they
 * last replied) from one waiting on Flagship.
 */
export function staleness(lastClient: Date | null, lastOutreach: Date | null, stage: StageRule, today: Date) {
  const days = lastClient ? wholeDays(lastClient, today) : null;
  const stale =
    stage.staleAfterDays !== null && (lastClient === null || daysBetween(lastClient, today) > stage.staleAfterDays);
  const waitingOn: "client" | "flagship" | null =
    lastOutreach && (!lastClient || lastOutreach > lastClient) ? "client" : lastClient ? "flagship" : null;
  return { days, stale, waitingOn, outreachDays: lastOutreach ? wholeDays(lastOutreach, today) : null };
}

export type CardTask = {
  id: string;
  title: string;
  order: number; // the SOP order within the stage
  dueRule: string | null;
  ownerName: string;
  ownerActive: boolean;
  dueAt: Date | null;
  done: boolean;
  completedAt: Date | null;
  /** Set for a task a workflow hasn't created yet: the date HubSpot will create it. */
  scheduledFor?: Date | null;
  /** A workflow task HubSpot never created for this deal (it can't be ticked here). */
  notCreated?: boolean;
};

export type ChecklistItem = CardTask & {
  overdue: boolean;
  /** For open tasks with no due date: the earlier step the date depends on. */
  waitingOn: string | null;
};

/** The stage checklist in SOP order, with "X of Y done" and the next open task. */
export function checklist(tasks: CardTask[], today: Date) {
  const sorted = [...tasks].sort((a, b) => a.order - b.order);
  const items: ChecklistItem[] = sorted.map((t, i) => ({
    ...t,
    overdue: !t.scheduledFor && !t.notCreated && !t.done && t.dueAt !== null && t.dueAt < today,
    waitingOn: !t.scheduledFor && !t.notCreated && !t.done && t.dueAt === null ? (sorted[i - 1]?.title ?? null) : null,
  }));
  return {
    items,
    done: items.filter((t) => t.done).length,
    total: items.length,
    next: items.find((t) => !t.done && !t.scheduledFor && !t.notCreated) ?? null,
    notCreated: items.filter((t) => t.notCreated).length,
  };
}

export type DelayedTemplate = {
  id: number;
  order: number;
  title: string;
  dueRule: string;
  createdAfterDays: number;
};

/**
 * Tasks a workflow creates only after a delay (like "Follow up if no reply"),
 * shown greyed out as "Scheduled" until HubSpot creates them. The date is the
 * day the deal entered the stage plus the delay. If a day passes after that
 * date with no task, the workflow skipped it (for example, the client replied),
 * and it's no longer shown.
 */
export function scheduledTasks(
  templates: DelayedTemplate[],
  existingTemplateIds: Set<number>,
  stageEnteredAt: Date | null,
  ownerName: string,
  today: Date,
): CardTask[] {
  if (!stageEnteredAt) return [];
  return templates
    .filter((t) => !existingTemplateIds.has(t.id))
    .map((t) => ({ t, at: new Date(stageEnteredAt.getTime() + t.createdAfterDays * 86_400_000) }))
    .filter(({ at }) => today.getTime() < at.getTime() + 86_400_000)
    .map(({ t, at }) => ({
      id: `scheduled-${t.id}`, title: t.title, order: t.order, dueRule: t.dueRule,
      ownerName, ownerActive: true, dueAt: null, done: false, completedAt: null, scheduledFor: at,
    }));
}

export type WorkflowTemplate = { id: number; order: number; title: string; dueRule: string; assignee: string };

/** Workflow tasks are created within minutes of a stage change; allow for that and the sync. */
const WORKFLOW_GRACE_MS = 2 * 3_600_000;

/**
 * The stage's workflow tasks (those created right away, not after a delay) that
 * HubSpot hasn't created for this deal, so the card still shows the whole stage.
 * Usually the deal entered the stage before the workflow existed, or skipped it.
 */
export function missingWorkflowTasks(
  templates: WorkflowTemplate[],
  existingTemplateIds: Set<number>,
  stageEnteredAt: Date | null,
  dealOwnerName: string,
  today: Date,
): CardTask[] {
  if (!stageEnteredAt || today.getTime() - stageEnteredAt.getTime() < WORKFLOW_GRACE_MS) return [];
  const ownerFor = (a: string) => (a === "fady" ? "Fady" : a === "meredith" ? "Meredith" : dealOwnerName);
  return templates
    .filter((t) => !existingTemplateIds.has(t.id))
    .map((t) => ({
      id: `missing-${t.id}`, title: t.title, order: t.order, dueRule: t.dueRule,
      ownerName: ownerFor(t.assignee), ownerActive: true, dueAt: null, done: false, completedAt: null, notCreated: true,
    }));
}

/** Which booking the stage needs: the intro call in New Lead, the presentation by the end of Scoping. */
export function bookingNeeded(stageKey: string) {
  return {
    intro: stageKey === "new_lead",
    presentation: stageKey === "scoping",
  };
}

export const isFigmaLink = (url: string | null) => !!url && /^https:\/\/([a-z0-9-]+\.)*figma\.com\//i.test(url);
