// The action bar: what hasn't been done (Overdue), what's next (Next up),
// who owns it (By person), what the SOP says is missing (Gaps), and which
// deals have gone quiet (Stale). Plain functions so they can be tested.

import { isFigmaLink, wholeDays } from "./board";
import { centralMidnight, centralParts } from "./time";

export type Person = { slug: string; name: string };

export type ActionTask = {
  id: string;
  dealId: string;
  dealName: string;
  title: string;
  /** The team member who owns it; null when the owner is former staff or not on the team. */
  ownerSlug: string | null;
  ownerName: string;
  dueAt: Date | null;
  /** For tasks with no due date: the earlier step the date depends on. */
  waitingOn: string | null;
};

/** The order people appear in: the PRD lists Meredith, Fady, Morgan. */
export const PEOPLE_ORDER = ["meredith", "fady", "morgan"];
/** Next up lists Fady first, since other tasks wait on his approvals and calls. */
export const NEXT_UP_ORDER = ["fady", "meredith", "morgan"];

const rank = (order: string[], slug: string | null) => {
  const i = slug ? order.indexOf(slug) : -1;
  return i === -1 ? order.length : i;
};
const byDue = (a: ActionTask, b: ActionTask) =>
  (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity) || a.dealName.localeCompare(b.dealName);

export const isOverdue = (t: ActionTask, today: Date) => t.dueAt !== null && t.dueAt < today;

/**
 * The end of the Next up window: midnight Central after the 3rd business day
 * after today. Business days are Monday to Friday (holidays not counted yet).
 */
export function businessWindowEnd(today: Date, businessDays = 3) {
  const { year, month, day } = centralParts(today);
  let ahead = 0;
  let k = 0;
  while (ahead < businessDays) {
    k += 1;
    const weekday = new Date(Date.UTC(year, month - 1, day + k)).getUTCDay(); // 0 Sunday … 6 Saturday
    if (weekday !== 0 && weekday !== 6) ahead += 1;
  }
  return centralDay(year, month, day + k + 1);
}

/** Midnight Central on a date whose day may run past the end of the month. */
function centralDay(year: number, month: number, day: number) {
  const d = new Date(Date.UTC(year, month - 1, day));
  return centralMidnight(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Every open task past its due date, oldest first, with whole days overdue. */
export function overdueTasks(tasks: ActionTask[], today: Date) {
  return tasks
    .filter((t) => isOverdue(t, today))
    .sort(byDue)
    .map((t) => ({ ...t, daysOverdue: wholeDays(t.dueAt!, today) }));
}

/** Overdue count for each person, in PRD order. */
export function overdueCounts(tasks: ActionTask[], today: Date, people: Person[]) {
  return people.map((p) => ({ ...p, count: tasks.filter((t) => t.ownerSlug === p.slug && isOverdue(t, today)).length }));
}

/** Tasks due from now through the next 3 business days, grouped by owner, Fady first. */
export function nextUp(tasks: ActionTask[], today: Date, people: Person[]) {
  const end = businessWindowEnd(today);
  const due = tasks.filter((t) => t.dueAt !== null && t.dueAt >= today && t.dueAt < end).sort(byDue);
  const groups = [...people]
    .sort((a, b) => rank(NEXT_UP_ORDER, a.slug) - rank(NEXT_UP_ORDER, b.slug))
    .map((p) => ({ ...p, tasks: due.filter((t) => t.ownerSlug === p.slug) }));
  const unowned = due.filter((t) => !people.some((p) => p.slug === t.ownerSlug));
  if (unowned.length) groups.push({ slug: "", name: "No active owner", tasks: unowned });
  return { end, groups };
}

/** One column per person: their open tasks across all deals, overdue at the top. */
export function byPerson(tasks: ActionTask[], today: Date, people: Person[]) {
  return people.map((p) => {
    const mine = tasks.filter((t) => t.ownerSlug === p.slug);
    return {
      ...p,
      tasks: [...mine.filter((t) => isOverdue(t, today)).sort(byDue), ...mine.filter((t) => !isOverdue(t, today)).sort(byDue)],
    };
  });
}

export type GapInput = {
  stageKey: string;
  /** Proposal, Negotiation: stages where the SOP expects an Amount and a deck. */
  proposalOrLater: boolean;
  /** Past the stage's day limit (used for Scoping: the presentation is due by the end of the stage). */
  overLimit: boolean;
  leadSource: string | null;
  amount: number | null;
  deckUrl: string | null;
  contractUrl: string | null;
  /** A PandaDoc contract was matched to the deal, but the Contract link field is empty. */
  contractFound: boolean;
  hasIntroCall: boolean;
  hasPresentation: boolean;
  contactCount: number;
  /** Open tasks whose owner is former staff or not on the team. */
  ownerlessTasks: { title: string; ownerName: string }[];
  /** This stage's workflow tasks HubSpot never created for the deal. */
  notCreatedTasks?: number;
};

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** What the SOP requires that this deal is missing, in plain words. */
export function dealGaps(d: GapInput): string[] {
  const gaps: string[] = [];
  if (!d.leadSource?.trim()) gaps.push("No lead source");
  if (d.stageKey === "new_lead" && !d.hasIntroCall) gaps.push("No intro discovery call booked");
  if (!d.hasPresentation && ((d.stageKey === "scoping" && d.overLimit) || d.proposalOrLater)) {
    gaps.push(d.stageKey === "scoping" ? "No proposal presentation booked, and Scoping is past its limit" : "No proposal presentation booked");
  }
  if (d.proposalOrLater && d.amount === null) gaps.push("No Amount");
  if (d.proposalOrLater && !d.deckUrl) gaps.push("No proposal deck link");
  if (d.deckUrl && !isFigmaLink(d.deckUrl)) gaps.push(`Deck link isn't a Figma link (${host(d.deckUrl)})`);
  if (d.stageKey === "negotiation" && !d.contractUrl) {
    gaps.push(d.contractFound ? "No contract link (a PandaDoc contract was found: add its link)" : "No contract link");
  }
  if (d.contactCount === 0) gaps.push("No contact on the deal");
  if (d.notCreatedTasks) gaps.push(`${d.notCreatedTasks} stage task${d.notCreatedTasks === 1 ? "" : "s"} not created in HubSpot`);
  for (const t of d.ownerlessTasks) gaps.push(`No active owner for “${t.title}” (${t.ownerName})`);
  return gaps;
}

/**
 * A person's to-do list, by when it's due: overdue, today (until midnight
 * Central), the next 7 days, later, and tasks with no due date yet.
 */
export function todoGroups<T extends ActionTask>(tasks: T[], today: Date) {
  const { year, month, day } = centralParts(today);
  const tomorrow = centralDay(year, month, day + 1);
  const weekEnd = centralDay(year, month, day + 8);
  const sorted = [...tasks].sort(byDue);
  return {
    overdue: sorted.filter((t) => t.dueAt !== null && t.dueAt < today),
    today: sorted.filter((t) => t.dueAt !== null && t.dueAt >= today && t.dueAt < tomorrow),
    week: sorted.filter((t) => t.dueAt !== null && t.dueAt >= tomorrow && t.dueAt < weekEnd),
    later: sorted.filter((t) => t.dueAt !== null && t.dueAt >= weekEnd),
    noDate: sorted.filter((t) => t.dueAt === null),
  };
}
