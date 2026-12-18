import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  checklist, isFigmaLink, missingWorkflowTasks, scheduledTasks, stageAge, staleness, wholeDays, type CardTask, type StageRule,
} from "@/lib/rules/board";
import { daysBetween } from "@/lib/rules/time";

export type DealTask = CardTask & { stage: string; stageLabel: string; completedBy: string | null };

export type DealDetail = {
  id: string;
  name: string;
  pipeline: "new_business" | "nurture";
  company: string | null;
  stage: StageRule | null;
  amount: number | null;
  serviceType: string | null;
  leadSource: string | null;
  clientType: "new" | "returning" | "reactivated" | null;
  owner: string | null;
  createdAt: Date;
  closeDate: Date | null;
  /** When the dashboard last copied this deal from HubSpot. */
  syncedAt: string | null;
  stageDays: number | null;
  overLimit: boolean;
  clientDays: number | null;
  stale: boolean;
  waitingOn: "client" | "flagship" | null;
  outreachDays: number | null;

  documents: {
    deck: { url: string; figma: boolean } | null;
    prepDoc: string | null;
    preRead: string | null;
    contractUrl: string | null;
    /** PandaDoc documents matched to the deal by name. */
    contracts: { name: string; status: string; url: string | null; sentAt: Date | null; completedAt: Date | null; daysWaiting: number | null }[];
  };
  contacts: { id: string; name: string; title: string | null; email: string | null; lastContactedAt: Date | null }[];

  /** The current stage's checklist, in SOP order. */
  checklist: ReturnType<typeof checklist>;
  /** Tasks from earlier stages: completed (with who and when), plus any left open. */
  earlierTasks: DealTask[];
  /** Tasks that aren't SOP stage tasks. */
  otherTasks: DealTask[];

  /** days is null for a closed stage the deal is still in (time there doesn't mean anything). */
  stageHistory: { stage: string; label: string; enteredAt: Date; exitedAt: Date | null; days: number | null }[];
  activity: { id: string; type: string; direction: string; at: Date; meetingType: string | null; summary: string | null; upcoming: boolean }[];

  intro: Date | null;
  presentation: Date | null;
  /** The earliest scheduled activity after today, if any. */
  nextActivity: { type: string; at: Date; summary: string | null } | null;
};

const date = (s: string | null) => (s ? new Date(s) : null);

/** One deal with everything the deal page shows; null if it doesn't exist (or isn't readable). */
export async function getDeal(id: string, todayOrPromise: Date | Promise<Date>): Promise<DealDetail | null> {
  const supabase = await createClient();
  // Everything in one round trip to the database: the deal and all its parts at once.
  const [dealRes, stagesRes, ownersRes, historyRes, tasksRes, activityRes, contactsRes, contractsRes, delayedRes] = await Promise.all([
    supabase.from("deals").select("*, companies(name)").eq("hubspot_id", id).maybeSingle(),
    supabase.from("stages").select("key, label, sort_order, is_open, stage_limit_days, stale_after_days"),
    supabase.from("owners").select("hubspot_owner_id, first_name, last_name, active"),
    supabase.from("deal_stage_history").select("stage, entered_at, exited_at").eq("deal_id", id),
    supabase
      .from("tasks")
      .select("hubspot_id, template_id, title, owner_hubspot_id, due_at, status, completed_at, completed_by_hubspot_id, task_templates(stage, sort_order, due_rule)")
      .eq("deal_id", id),
    supabase.from("activities").select("hubspot_id, type, direction, occurred_at, meeting_type, summary").eq("deal_id", id).order("occurred_at", { ascending: false }).limit(500),
    supabase.from("deal_contacts").select("contacts(hubspot_id, first_name, last_name, title, email, last_contacted_at)").eq("deal_id", id),
    supabase.from("contracts").select("name, status, url, sent_at, completed_at").eq("deal_id", id),
    supabase.from("task_templates").select("id, stage, sort_order, title, due_rule, created_after_days, assignee").eq("in_workflow", true),
  ]);
  if (dealRes.error) throw new Error(`Couldn't read the deal: ${dealRes.error.message}`);
  const d = dealRes.data;
  if (!d) return null;
  const today = await todayOrPromise;
  for (const r of [stagesRes, ownersRes, historyRes, tasksRes, activityRes, contactsRes, contractsRes]) {
    if (r.error) throw new Error(`Couldn't read the deal: ${r.error.message}`);
  }

  const stages = new Map<string, StageRule>(
    stagesRes.data!.map((s) => [
      s.key,
      { key: s.key, label: s.label, sortOrder: s.sort_order, isOpen: s.is_open, limitDays: s.stage_limit_days, staleAfterDays: s.stale_after_days },
    ]),
  );
  const owners = new Map(ownersRes.data!.map((o) => [o.hubspot_owner_id, { name: o.first_name ?? o.last_name ?? "Unknown", active: o.active }]));
  const stage = d.stage ? (stages.get(d.stage) ?? null) : null;

  const age = stage ? stageAge(date(d.stage_entered_at), stage, today) : { days: null, overLimit: false };
  const st = stage
    ? staleness(date(d.last_client_contact_at), date(d.last_outreach_at), stage, today)
    : { days: null, stale: false, waitingOn: null, outreachDays: null };

  // Tasks
  const all: DealTask[] = (tasksRes.data as unknown as TaskRow[]).map((t) => {
    const tpl = Array.isArray(t.task_templates) ? t.task_templates[0] : t.task_templates;
    const owner = t.owner_hubspot_id ? owners.get(t.owner_hubspot_id) : undefined;
    const by = t.completed_by_hubspot_id ? owners.get(t.completed_by_hubspot_id) : undefined;
    const stageKey = tpl?.stage ?? "";
    return {
      id: t.hubspot_id, title: t.title, order: tpl?.sort_order ?? 999, dueRule: tpl?.due_rule ?? null,
      ownerName: owner?.name ?? "No owner", ownerActive: owner?.active ?? false,
      dueAt: date(t.due_at), done: t.status === "done", completedAt: date(t.completed_at),
      stage: stageKey, stageLabel: stages.get(stageKey)?.label ?? "", completedBy: by?.name ?? null,
    };
  });
  const sopTasks = all.filter((t) => t.stage);
  // Tasks a workflow will create after a delay (empty until migration 0007 adds the delays)
  const workflow = ((delayedRes.data ?? []) as { id: number; stage: string; sort_order: number; title: string; due_rule: string; created_after_days: number | null; assignee: string }[])
    .filter((t) => t.stage === d.stage);
  const delayed = workflow
    .filter((t) => t.created_after_days !== null)
    .map((t) => ({ id: t.id, order: t.sort_order, title: t.title, dueRule: t.due_rule, createdAfterDays: t.created_after_days! }));
  const immediate = workflow
    .filter((t) => t.created_after_days === null)
    .map((t) => ({ id: t.id, order: t.sort_order, title: t.title, dueRule: t.due_rule, assignee: t.assignee }));
  const existingTemplates = new Set((tasksRes.data as unknown as { template_id: number | null }[]).map((t) => t.template_id).filter((x) => x !== null));
  const dealOwner = d.owner_hubspot_id ? owners.get(d.owner_hubspot_id)?.name : undefined;
  const scheduled = [
    ...scheduledTasks(delayed, existingTemplates, date(d.stage_entered_at), dealOwner ?? "Deal owner", today),
    ...missingWorkflowTasks(immediate, existingTemplates, date(d.stage_entered_at), dealOwner ?? "Deal owner", today),
  ].map((t) => ({ ...t, stage: d.stage!, stageLabel: stage?.label ?? "", completedBy: null }));
  const current = checklist([...sopTasks.filter((t) => t.stage === d.stage), ...scheduled], today);
  const order = (key: string) => stages.get(key)?.sortOrder ?? 0;
  const earlierTasks = sopTasks
    .filter((t) => t.stage !== d.stage)
    .sort((a, b) => order(a.stage) - order(b.stage) || a.order - b.order);
  const otherTasks = all.filter((t) => !t.stage).sort((a, b) => (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity));

  // Stage history, oldest first, with days spent (to today for the current stage)
  const stageHistory = historyRes.data!
    .map((h) => {
      const enteredAt = new Date(h.entered_at);
      const exitedAt = date(h.exited_at);
      return {
        stage: h.stage, label: stages.get(h.stage)?.label ?? h.stage, enteredAt, exitedAt,
        days: !exitedAt && stages.get(h.stage)?.isOpen === false ? null : Math.max(0, Math.floor(daysBetween(enteredAt, exitedAt ?? today))),
      };
    })
    .sort((a, b) => a.enteredAt.getTime() - b.enteredAt.getTime());

  const activity = activityRes.data!.map((a) => ({
    id: a.hubspot_id, type: a.type, direction: a.direction, at: new Date(a.occurred_at),
    meetingType: a.meeting_type, summary: a.summary, upcoming: new Date(a.occurred_at) > today,
  }));
  const latest = (type: string) =>
    activity.filter((a) => a.meetingType === type).sort((a, b) => b.at.getTime() - a.at.getTime())[0]?.at ?? null;
  const upcoming = activity.filter((a) => a.upcoming).sort((a, b) => a.at.getTime() - b.at.getTime())[0];

  type ContactRow = { hubspot_id: string; first_name: string | null; last_name: string | null; title: string | null; email: string | null; last_contacted_at: string | null };
  const contacts = (contactsRes.data as unknown as { contacts: ContactRow | ContactRow[] | null }[])
    .flatMap((r) => (Array.isArray(r.contacts) ? r.contacts : r.contacts ? [r.contacts] : []))
    .map((c) => ({
      id: c.hubspot_id,
      name: [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email || "Unnamed contact",
      title: c.title, email: c.email, lastContactedAt: date(c.last_contacted_at),
    }))
    .sort((a, b) => (b.lastContactedAt?.getTime() ?? 0) - (a.lastContactedAt?.getTime() ?? 0));

  const contracts = contractsRes.data!.map((c) => {
    const sentAt = date(c.sent_at);
    const completedAt = date(c.completed_at);
    return {
      name: c.name, status: c.status, url: c.url, sentAt, completedAt,
      daysWaiting: sentAt && !completedAt && (c.status === "sent" || c.status === "viewed") ? wholeDays(sentAt, today) : null,
    };
  });

  const company = Array.isArray(d.companies) ? d.companies[0]?.name : d.companies?.name;

  return {
    id: d.hubspot_id, name: d.name, pipeline: d.pipeline, company: company ?? null, stage,
    amount: d.amount === null ? null : Number(d.amount), serviceType: d.service_type, leadSource: d.lead_source,
    clientType: d.client_type, owner: d.owner_hubspot_id ? (owners.get(d.owner_hubspot_id)?.name ?? null) : null,
    createdAt: new Date(d.created_at_hs), closeDate: date(d.close_date), syncedAt: d.synced_at ?? null,
    stageDays: age.days, overLimit: age.overLimit, clientDays: st.days, stale: st.stale,
    waitingOn: st.waitingOn, outreachDays: st.outreachDays,
    documents: {
      deck: d.proposal_deck_url ? { url: d.proposal_deck_url, figma: isFigmaLink(d.proposal_deck_url) } : null,
      prepDoc: d.proposal_content_doc_url, preRead: d.pre_read_url, contractUrl: d.contract_url, contracts,
    },
    contacts,
    checklist: current,
    earlierTasks,
    otherTasks,
    stageHistory,
    activity,
    intro: latest("intro_discovery_call"),
    presentation: latest("proposal_presentation"),
    nextActivity: upcoming ? { type: upcoming.meetingType ?? upcoming.type, at: upcoming.at, summary: upcoming.summary } : null,
  };
}

type TaskRow = {
  hubspot_id: string;
  title: string;
  owner_hubspot_id: string | null;
  due_at: string | null;
  status: string;
  completed_at: string | null;
  completed_by_hubspot_id: string | null;
  task_templates: { stage: string; sort_order: number; due_rule: string } | { stage: string; sort_order: number; due_rule: string }[] | null;
};
