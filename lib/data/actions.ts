import "server-only";
import { createClient } from "@/lib/supabase/server";
import { dealGaps, PEOPLE_ORDER, type ActionTask, type Person } from "@/lib/rules/actions";
import { checklist, missingWorkflowTasks, stageAge, staleness, type CardTask, type StageRule } from "@/lib/rules/board";

export type StaleDeal = {
  id: string;
  name: string;
  stageLabel: string;
  /** Whole days since the client was last heard from; null = never. */
  days: number | null;
  staleAfterDays: number;
  waitingOn: "client" | "flagship" | null;
  /** Who the flag goes to (team member slugs). Scoping also nudges Fady. */
  flagTo: string[];
};

export type DealGaps = { id: string; name: string; stageLabel: string; ownerSlug: string | null; gaps: string[] };

export type ActionData = {
  people: Person[];
  tasks: ActionTask[];
  stale: StaleDeal[];
  gaps: DealGaps[];
};

const date = (s: string | null) => (s ? new Date(s) : null);

/** Everything the action bar needs: open tasks, stale deals and gaps on open New Business deals. */
export async function getActionData(today: Date): Promise<ActionData> {
  const supabase = await createClient();
  const [stagesRes, teamRes, ownersRes, dealsRes] = await Promise.all([
    supabase.from("stages").select("key, label, sort_order, is_open, stage_limit_days, stale_after_days, stale_flag_assignee"),
    supabase.from("team_members").select("slug, name, hubspot_owner_id, active"),
    supabase.from("owners").select("hubspot_owner_id, first_name, last_name, active"),
    supabase
      .from("deals")
      .select("hubspot_id, name, stage, amount, lead_source, owner_hubspot_id, stage_entered_at, proposal_deck_url, contract_url, last_client_contact_at, last_outreach_at")
      .eq("pipeline", "new_business"),
  ]);
  for (const r of [stagesRes, teamRes, ownersRes, dealsRes]) if (r.error) throw new Error(`Couldn't read the action bar: ${r.error.message}`);

  const stages = new Map(
    stagesRes.data!.map((s) => [
      s.key,
      {
        rule: {
          key: s.key, label: s.label, sortOrder: s.sort_order, isOpen: s.is_open,
          limitDays: s.stage_limit_days, staleAfterDays: s.stale_after_days,
        } satisfies StageRule,
        flagAssignee: s.stale_flag_assignee as string | null,
      },
    ]),
  );
  const proposalOrder = stages.get("proposal")?.rule.sortOrder ?? Infinity;

  // People: active team members who have a HubSpot user, in PRD order (Meredith, Fady, Morgan)
  const team = teamRes.data!.filter((m) => m.active && m.hubspot_owner_id);
  const rank = (slug: string) => (PEOPLE_ORDER.indexOf(slug) + 1 || 99);
  const people: Person[] = team
    .map((m) => ({ slug: m.slug, name: m.name }))
    .sort((a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name));
  const slugByOwner = new Map(team.map((m) => [m.hubspot_owner_id as string, m.slug]));
  const ownerName = new Map(ownersRes.data!.map((o) => [o.hubspot_owner_id, o.first_name ?? o.last_name ?? "Unknown"]));
  const nameOf = (ownerId: string | null) => (ownerId ? (ownerName.get(ownerId) ?? "Unknown") : "No owner");

  const openDeals = dealsRes.data!.filter((d) => stages.get(d.stage)?.rule.isOpen);
  const ids = openDeals.map((d) => d.hubspot_id);
  if (!ids.length) return { people, tasks: [], stale: [], gaps: [] };

  const [tasksRes, meetingsRes, contractsRes, contactsRes, workflowRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("hubspot_id, deal_id, template_id, title, owner_hubspot_id, due_at, status, completed_at, task_templates(stage, sort_order)")
      .in("deal_id", ids)
      .limit(10000),
    supabase.from("activities").select("deal_id, meeting_type").in("deal_id", ids).eq("type", "meeting").limit(10000),
    supabase.from("contracts").select("deal_id").in("deal_id", ids),
    supabase.from("deal_contacts").select("deal_id").in("deal_id", ids).limit(10000),
    supabase.from("task_templates").select("id, stage, sort_order, title, due_rule, assignee, created_after_days").eq("in_workflow", true),
  ]);
  for (const r of [tasksRes, meetingsRes, contractsRes, contactsRes, workflowRes]) if (r.error) throw new Error(`Couldn't read the action bar: ${r.error.message}`);

  const dealName = new Map(openDeals.map((d) => [d.hubspot_id, d.name]));

  // Open tasks. For SOP tasks with no due date, work out which earlier step they wait on
  // the same way the card checklist does (tasks grouped by deal and stage, in SOP order).
  const rows = tasksRes.data as unknown as TaskRow[];
  const groups = new Map<string, (CardTask & { row: TaskRow })[]>();
  const tasks: ActionTask[] = [];
  const toTask = (t: TaskRow, waitingOn: string | null): ActionTask => ({
    id: t.hubspot_id, dealId: t.deal_id, dealName: dealName.get(t.deal_id) ?? "", title: t.title,
    ownerSlug: t.owner_hubspot_id ? (slugByOwner.get(t.owner_hubspot_id) ?? null) : null,
    ownerName: nameOf(t.owner_hubspot_id), dueAt: date(t.due_at), waitingOn,
  });
  for (const t of rows) {
    const tpl = Array.isArray(t.task_templates) ? t.task_templates[0] : t.task_templates;
    if (!tpl) {
      if (t.status === "open") tasks.push(toTask(t, null));
      continue;
    }
    const key = `${t.deal_id}|${tpl.stage}`;
    const list = groups.get(key) ?? [];
    list.push({
      id: t.hubspot_id, title: t.title, order: tpl.sort_order, dueRule: null, ownerName: "", ownerActive: true,
      dueAt: date(t.due_at), done: t.status === "done", completedAt: date(t.completed_at), row: t,
    });
    groups.set(key, list);
  }
  for (const list of groups.values()) {
    const byId = new Map(list.map((t) => [t.id, t.row]));
    for (const item of checklist(list, today).items) if (!item.done) tasks.push(toTask(byId.get(item.id)!, item.waitingOn));
  }

  const intro = new Set<string>();
  const presentation = new Set<string>();
  for (const m of meetingsRes.data as { deal_id: string; meeting_type: string | null }[]) {
    if (m.meeting_type === "intro_discovery_call") intro.add(m.deal_id);
    if (m.meeting_type === "proposal_presentation") presentation.add(m.deal_id);
  }
  const contractFound = new Set((contractsRes.data as { deal_id: string }[]).map((c) => c.deal_id));
  const contactCount = new Map<string, number>();
  for (const c of contactsRes.data as { deal_id: string }[]) contactCount.set(c.deal_id, (contactCount.get(c.deal_id) ?? 0) + 1);

  const stale: StaleDeal[] = [];
  const gaps: DealGaps[] = [];
  for (const d of openDeals) {
    const s = stages.get(d.stage)!;
    const ownerSlug = d.owner_hubspot_id ? (slugByOwner.get(d.owner_hubspot_id) ?? null) : null;

    const st = staleness(date(d.last_client_contact_at), date(d.last_outreach_at), s.rule, today);
    if (st.stale && s.rule.staleAfterDays !== null) {
      const flagTo = new Set<string>();
      if (s.flagAssignee === "deal_owner" && ownerSlug) flagTo.add(ownerSlug);
      if (s.flagAssignee === "meredith" || s.flagAssignee === "fady") flagTo.add(s.flagAssignee);
      if (d.stage === "scoping") flagTo.add("fady"); // the PRD's nudge to Fady to push next steps
      stale.push({
        id: d.hubspot_id, name: d.name, stageLabel: s.rule.label, days: st.days,
        staleAfterDays: s.rule.staleAfterDays, waitingOn: st.waitingOn, flagTo: [...flagTo],
      });
    }

    const list = dealGaps({
      stageKey: d.stage,
      proposalOrLater: s.rule.sortOrder >= proposalOrder,
      overLimit: stageAge(date(d.stage_entered_at), s.rule, today).overLimit,
      leadSource: d.lead_source,
      amount: d.amount === null ? null : Number(d.amount),
      deckUrl: d.proposal_deck_url,
      contractUrl: d.contract_url,
      contractFound: contractFound.has(d.hubspot_id),
      hasIntroCall: intro.has(d.hubspot_id),
      hasPresentation: presentation.has(d.hubspot_id),
      contactCount: contactCount.get(d.hubspot_id) ?? 0,
      notCreatedTasks: missingWorkflowTasks(
        (workflowRes.data as { id: number; stage: string; sort_order: number; title: string; due_rule: string; assignee: string; created_after_days: number | null }[])
          .filter((t) => t.stage === d.stage && t.created_after_days === null)
          .map((t) => ({ id: t.id, order: t.sort_order, title: t.title, dueRule: t.due_rule, assignee: t.assignee })),
        new Set(rows.filter((t) => t.deal_id === d.hubspot_id && t.template_id !== null).map((t) => t.template_id!)),
        date(d.stage_entered_at), "", today,
      ).length,
      ownerlessTasks: tasks
        .filter((t) => t.dealId === d.hubspot_id && t.ownerSlug === null)
        .map((t) => ({ title: t.title, ownerName: t.ownerName })),
    });
    if (list.length) gaps.push({ id: d.hubspot_id, name: d.name, stageLabel: s.rule.label, ownerSlug, gaps: list });
  }

  // Longest without hearing from the client first (never heard = top)
  stale.sort((a, b) => (b.days ?? Infinity) - (a.days ?? Infinity));
  // Deals in later stages first: those gaps cost the most
  const order = (id: string) => stages.get(openDeals.find((d) => d.hubspot_id === id)!.stage)!.rule.sortOrder;
  gaps.sort((a, b) => order(b.id) - order(a.id) || a.name.localeCompare(b.name));

  return { people, tasks, stale, gaps };
}

type TaskRow = {
  hubspot_id: string;
  deal_id: string;
  template_id: number | null;
  title: string;
  owner_hubspot_id: string | null;
  due_at: string | null;
  status: string;
  completed_at: string | null;
  task_templates: { stage: string; sort_order: number } | { stage: string; sort_order: number }[] | null;
};
