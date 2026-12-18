import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  bookingNeeded, checklist, isFigmaLink, missingWorkflowTasks, scheduledTasks, stageAge, staleness, type CardTask, type DelayedTemplate, type StageRule,
} from "@/lib/rules/board";
import { centralMidnight, centralParts } from "@/lib/rules/time";

export type BoardCard = {
  id: string;
  name: string;
  amount: number | null;
  serviceType: string | null;
  returning: boolean;
  stageDays: number | null;
  overLimit: boolean;
  limitDays: number | null;
  clientDays: number | null;
  stale: boolean;
  staleAfterDays: number | null;
  waitingOn: "client" | "flagship" | null;
  outreachDays: number | null;
  intro: Date | null;
  presentation: Date | null;
  introNeeded: boolean;
  presentationNeeded: boolean;
  deck: "figma" | "other" | null;
  prepDoc: boolean;
  contract: "linked" | "found" | null;
  tasks: ReturnType<typeof checklist>;
};

export type BoardColumn = { key: string; label: string; cards: BoardCard[]; total: number };

export type ClosedColumn = { key: "closed_won" | "closed_lost"; label: string; deals: { id: string; name: string; amount: number | null }[]; total: number };

export type BoardData = { columns: BoardColumn[]; closed: ClosedColumn[]; monthLabel: string };

const date = (s: string | null) => (s ? new Date(s) : null);
const num = (n: unknown) => (n === null || n === undefined ? null : Number(n));

/** The New Business board, as the signed-in user can read it. */
export async function getBoardData(today: Date): Promise<BoardData> {
  const supabase = await createClient();
  const [stagesRes, dealsRes, ownersRes, delayedRes] = await Promise.all([
    supabase.from("stages").select("key, label, sort_order, is_open, stage_limit_days, stale_after_days"),
    supabase
      .from("deals")
      .select("hubspot_id, name, stage, amount, service_type, client_type, close_date, stage_entered_at, proposal_deck_url, proposal_content_doc_url, contract_url, last_client_contact_at, last_outreach_at, owner_hubspot_id")
      .eq("pipeline", "new_business"),
    supabase.from("owners").select("hubspot_owner_id, first_name, last_name, active"),
    supabase.from("task_templates").select("id, stage, sort_order, title, due_rule, created_after_days, assignee").eq("in_workflow", true),
  ]);
  for (const r of [stagesRes, dealsRes, ownersRes]) if (r.error) throw new Error(`Couldn't read the board: ${r.error.message}`);

  const stages: StageRule[] = stagesRes.data!
    .map((s) => ({
      key: s.key, label: s.label, sortOrder: s.sort_order, isOpen: s.is_open,
      limitDays: s.stage_limit_days, staleAfterDays: s.stale_after_days,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const stageByKey = new Map(stages.map((s) => [s.key, s]));
  const openKeys = new Set(stages.filter((s) => s.isOpen).map((s) => s.key));

  // Closed this month (Central time)
  const { year, month } = centralParts(today);
  const monthStart = centralMidnight(year, month);
  const monthEnd = centralMidnight(year, month + 1);
  const closedThisMonth = (d: { stage: string; close_date: string | null }) =>
    (d.stage === "closed_won" || d.stage === "closed_lost") && d.close_date !== null &&
    new Date(d.close_date) >= monthStart && new Date(d.close_date) < monthEnd;

  const openDeals = dealsRes.data!.filter((d) => openKeys.has(d.stage));
  const ids = openDeals.map((d) => d.hubspot_id);

  const [tasksRes, meetingsRes, contractsRes] = ids.length
    ? await Promise.all([
        supabase
          .from("tasks")
          .select("hubspot_id, deal_id, template_id, title, owner_hubspot_id, due_at, status, completed_at, task_templates(stage, sort_order, due_rule)")
          .in("deal_id", ids)
          .not("template_id", "is", null)
          .limit(10000),
        supabase.from("activities").select("deal_id, meeting_type, occurred_at").in("deal_id", ids).eq("type", "meeting").limit(10000),
        supabase.from("contracts").select("deal_id, url").in("deal_id", ids),
      ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
  for (const r of [tasksRes, meetingsRes, contractsRes]) if (r.error) throw new Error(`Couldn't read the board: ${r.error.message}`);

  const owners = new Map(
    ownersRes.data!.map((o) => [o.hubspot_owner_id, { name: o.first_name ?? o.last_name ?? "Unknown", active: o.active }]),
  );

  const tasksByDeal = new Map<string, (CardTask & { stage: string })[]>();
  const templatesByDeal = new Map<string, Set<number>>();
  for (const t of tasksRes.data as unknown as TaskRow[]) {
    const tpl = Array.isArray(t.task_templates) ? t.task_templates[0] : t.task_templates;
    if (!tpl) continue;
    templatesByDeal.set(t.deal_id, (templatesByDeal.get(t.deal_id) ?? new Set()).add(t.template_id));
    const owner = t.owner_hubspot_id ? owners.get(t.owner_hubspot_id) : undefined;
    const list = tasksByDeal.get(t.deal_id) ?? [];
    list.push({
      id: t.hubspot_id, title: t.title, order: tpl.sort_order, dueRule: tpl.due_rule, stage: tpl.stage,
      ownerName: owner?.name ?? "No owner", ownerActive: owner?.active ?? false,
      dueAt: date(t.due_at), done: t.status === "done", completedAt: date(t.completed_at),
    });
    tasksByDeal.set(t.deal_id, list);
  }

  const workflow = (delayedRes.data ?? []) as { id: number; stage: string; sort_order: number; title: string; due_rule: string; created_after_days: number | null; assignee: string }[];
  const delayed = workflow
    .filter((t) => t.created_after_days !== null)
    .map((t): DelayedTemplate & { stage: string } => ({ id: t.id, stage: t.stage, order: t.sort_order, title: t.title, dueRule: t.due_rule, createdAfterDays: t.created_after_days! }));
  const immediate = workflow
    .filter((t) => t.created_after_days === null)
    .map((t) => ({ id: t.id, stage: t.stage, order: t.sort_order, title: t.title, dueRule: t.due_rule, assignee: t.assignee }));

  const meetings = new Map<string, { intro: Date | null; presentation: Date | null }>();
  for (const m of meetingsRes.data as { deal_id: string; meeting_type: string | null; occurred_at: string }[]) {
    const e = meetings.get(m.deal_id) ?? { intro: null, presentation: null };
    const at = new Date(m.occurred_at);
    if (m.meeting_type === "intro_discovery_call" && (!e.intro || at > e.intro)) e.intro = at;
    if (m.meeting_type === "proposal_presentation" && (!e.presentation || at > e.presentation)) e.presentation = at;
    meetings.set(m.deal_id, e);
  }
  const foundContracts = new Set((contractsRes.data as { deal_id: string }[]).map((c) => c.deal_id));

  const columns: BoardColumn[] = stages
    .filter((s) => s.isOpen)
    .map((s) => {
      const cards = openDeals
        .filter((d) => d.stage === s.key)
        .map((d): BoardCard => {
          const age = stageAge(date(d.stage_entered_at), s, today);
          const st = staleness(date(d.last_client_contact_at), date(d.last_outreach_at), s, today);
          const m = meetings.get(d.hubspot_id) ?? { intro: null, presentation: null };
          const needs = bookingNeeded(s.key);
          return {
            id: d.hubspot_id, name: d.name, amount: num(d.amount), serviceType: d.service_type,
            returning: d.client_type === "returning" || d.client_type === "reactivated",
            stageDays: age.days, overLimit: age.overLimit, limitDays: s.limitDays,
            clientDays: st.days, stale: st.stale, staleAfterDays: s.staleAfterDays,
            waitingOn: st.waitingOn, outreachDays: st.outreachDays,
            intro: m.intro, presentation: m.presentation,
            introNeeded: needs.intro && !m.intro,
            presentationNeeded: needs.presentation && !m.presentation,
            deck: d.proposal_deck_url ? (isFigmaLink(d.proposal_deck_url) ? "figma" : "other") : null,
            prepDoc: !!d.proposal_content_doc_url,
            contract: d.contract_url ? "linked" : foundContracts.has(d.hubspot_id) ? "found" : null,
            tasks: checklist(
              [
                ...(tasksByDeal.get(d.hubspot_id) ?? []).filter((t) => t.stage === s.key),
                ...scheduledTasks(
                  delayed.filter((t) => t.stage === s.key),
                  templatesByDeal.get(d.hubspot_id) ?? new Set(),
                  date(d.stage_entered_at),
                  (d.owner_hubspot_id && owners.get(d.owner_hubspot_id)?.name) || "Deal owner",
                  today,
                ),
                ...missingWorkflowTasks(
                  immediate.filter((t) => t.stage === s.key),
                  templatesByDeal.get(d.hubspot_id) ?? new Set(),
                  date(d.stage_entered_at),
                  (d.owner_hubspot_id && owners.get(d.owner_hubspot_id)?.name) || "Deal owner",
                  today,
                ),
              ],
              today,
            ),
          };
        })
        // Longest in stage first, so deals that have sat longest are at the top
        .sort((a, b) => (b.stageDays ?? 0) - (a.stageDays ?? 0));
      return { key: s.key, label: s.label, cards, total: cards.reduce((sum, c) => sum + (c.amount ?? 0), 0) };
    });

  const closed: ClosedColumn[] = (["closed_won", "closed_lost"] as const).map((key) => {
    const deals = dealsRes.data!
      .filter((d) => d.stage === key && closedThisMonth(d))
      .map((d) => ({ id: d.hubspot_id, name: d.name, amount: num(d.amount) }));
    return {
      key, label: stageByKey.get(key)?.label ?? key, deals,
      total: deals.reduce((sum, d) => sum + (d.amount ?? 0), 0),
    };
  });

  return { columns, closed, monthLabel: today.toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "long" }) };
}

type TaskRow = {
  hubspot_id: string;
  deal_id: string;
  template_id: number;
  title: string;
  owner_hubspot_id: string | null;
  due_at: string | null;
  status: string;
  completed_at: string | null;
  task_templates: { stage: string; sort_order: number; due_rule: string } | { stage: string; sort_order: number; due_rule: string }[] | null;
};
