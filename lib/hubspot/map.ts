// Turns HubSpot records into the dashboard's rows. Plain functions with no
// network or database, so they can be tested on their own.

export type Props = Record<string, string | null | undefined>;

export const PIPELINES: Record<string, "new_business" | "nurture"> = {
  default: "new_business",
  "2478723795": "nurture",
};

export const DEAL_PROPERTIES = [
  "dealname", "pipeline", "dealstage", "amount", "service_type", "lead_source", "client_type",
  "hubspot_owner_id", "createdate", "closedate", "hs_v2_date_entered_current_stage",
  "proposal_deck_link", "proposal_content_doc", "contract_link", "preread_link", "hs_lastmodifieddate",
];

/**
 * Deal property naming who last changed the deal from the dashboard. Created
 * by hand in HubSpot (single-line text); until it exists, the stamp is skipped.
 */
export const DASHBOARD_STAMP_PROPERTY = "last_updated_in_dashboard_by";

/** HubSpot property for each link the dashboard can edit. */
export const LINK_PROPERTIES = {
  deck: "proposal_deck_link",
  prepDoc: "proposal_content_doc",
  contract: "contract_link",
  preRead: "preread_link",
} as const;

export const TASK_PROPERTIES = [
  "hs_task_subject", "hs_task_status", "hs_timestamp", "hubspot_owner_id", "hs_createdate", "hs_task_completion_date",
];

export const ACTIVITY_PROPERTIES = {
  emails: ["hs_timestamp", "hs_email_direction", "hs_email_subject"],
  calls: ["hs_timestamp", "hs_call_title", "hs_call_status", "hs_call_direction"],
  meetings: ["hs_timestamp", "hs_meeting_start_time", "hs_meeting_title", "hs_activity_type", "hs_meeting_outcome"],
  notes: ["hs_timestamp", "hs_note_body"],
} as const;
export type ActivityKind = keyof typeof ACTIVITY_PROPERTIES;

const when = (v: string | null | undefined) => {
  if (!v) return null;
  const d = new Date(/^\d+$/.test(v) ? Number(v) : v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const text = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

export function clientType(v: string | null | undefined): "new" | "returning" | "reactivated" | null {
  const s = (v ?? "").toLowerCase();
  if (s.startsWith("new")) return "new";
  if (s.startsWith("returning")) return "returning";
  if (s.startsWith("reactivated")) return "reactivated";
  return null;
}

/**
 * Titles the stage workflows used before Dec 2026 ("Draft contract/SOW:Robles BioCeutics"),
 * and the SOP task each one is. Matched on how the title starts, since the deal
 * name was glued on with or without a colon or space.
 */
const OLD_TITLES: [string, string][] = [
  ["Reply + book intro call", "Reply and book the 60-minute intro discovery call"],
  ["Send pre-read to Fady", "Pre-read for Fady (Claude skill)"],
  ["Confirm decision-maker, deal value + engagement type", "Confirm decision-maker, deal value and engagement type"],
  ["Follow up, no reply yet", "Follow up if no reply"],
  ["Follow up on client's decision", "Follow up if no reply"],
  ["Add Granola notes + send follow-up", "Collect Granola notes and action steps"],
  ["Follow up with Fady on proposal content", "Write proposal content (Google Doc)"],
  ["Schedule proposal walkthrough", "Schedule proposal walkthrough"],
  ["Build proposal deck in Figma", "Build proposal deck in Figma"],
  ["Get deck approved, then move to Proposal", "Approve deck"],
  ["Log walkthrough outcome + next step from Fady", "Log outcome and next steps from Fady"],
  ["Confirm final terms with Fady/Meredith", "Confirm final terms"],
  ["Draft contract/SOW", "Draft contract and SOW in PandaDoc"],
  ["Send contract for signature", "Send contract through PandaDoc and email, cc Fady"],
  ["Follow up on signature", "Follow up on signature"],
];

/**
 * The SOP task name in a HubSpot task title: the text before " | "
 * ("Follow up if no reply | Kestrel Studio" → "Follow up if no reply"),
 * or for an old-style title, the SOP task it stands for.
 */
export function taskName(subject: string | null | undefined) {
  const s = (subject ?? "").trim();
  const i = s.indexOf(" | ");
  if (i !== -1) return s.slice(0, i).trim();
  const plain = s.replace(/[’‘]/g, "'");
  const old = OLD_TITLES.find(([start]) => plain.startsWith(start));
  return old ? old[1] : s;
}

export function dealRow(id: string, p: Props, stageKeyById: Map<string, string>) {
  const pipeline = PIPELINES[p.pipeline ?? ""];
  if (!pipeline) return null; // a pipeline the dashboard doesn't show
  const stage = pipeline === "new_business" ? (stageKeyById.get(p.dealstage ?? "") ?? null) : null;
  if (pipeline === "new_business" && !stage) return null;
  const amount = p.amount && p.amount.trim() !== "" && !Number.isNaN(Number(p.amount)) ? Number(p.amount) : null;
  return {
    hubspot_id: id,
    name: text(p.dealname) ?? "(no name)",
    pipeline,
    stage,
    amount,
    service_type: text(p.service_type),
    lead_source: text(p.lead_source),
    client_type: clientType(p.client_type),
    owner_hubspot_id: text(p.hubspot_owner_id),
    created_at_hs: when(p.createdate) ?? new Date().toISOString(),
    close_date: when(p.closedate),
    stage_entered_at: when(p.hs_v2_date_entered_current_stage),
    proposal_deck_url: text(p.proposal_deck_link),
    proposal_content_doc_url: text(p.proposal_content_doc),
    contract_url: text(p.contract_link),
    pre_read_url: text(p.preread_link),
    hubspot_updated_at: when(p.hs_lastmodifieddate),
  };
}

/**
 * Stage history from the deal's "dealstage" property history (newest first from
 * HubSpot). Consecutive repeats of the same stage are merged.
 */
export function stageHistory(
  dealId: string,
  versions: { value: string; timestamp: string }[],
  stageKeyById: Map<string, string>,
) {
  const sorted = [...versions]
    .map((v) => ({ key: stageKeyById.get(v.value), at: when(v.timestamp) }))
    .filter((v): v is { key: string; at: string } => !!v.key && !!v.at)
    .sort((a, b) => a.at.localeCompare(b.at));
  const rows: { deal_id: string; stage: string; entered_at: string; exited_at: string | null }[] = [];
  for (const v of sorted) {
    const last = rows[rows.length - 1];
    if (last && last.stage === v.key) continue;
    if (last) last.exited_at = v.at;
    rows.push({ deal_id: dealId, stage: v.key, entered_at: v.at, exited_at: null });
  }
  // The same stage entered twice at the same moment can't be stored twice
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = `${r.stage}|${r.entered_at}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function taskRow(
  id: string,
  dealId: string,
  p: Props,
  templateIdFor: (name: string, createdAt: string | null) => number | null,
) {
  const done = p.hs_task_status === "COMPLETED";
  const subject = text(p.hs_task_subject) ?? "(no title)";
  return {
    hubspot_id: id,
    deal_id: dealId,
    template_id: templateIdFor(taskName(subject), when(p.hs_createdate)),
    title: taskName(subject),
    owner_hubspot_id: text(p.hubspot_owner_id),
    due_at: when(p.hs_timestamp),
    status: done ? ("done" as const) : ("open" as const),
    completed_at: done ? (when(p.hs_task_completion_date) ?? when(p.hs_timestamp)) : null,
    created_at_hs: when(p.hs_createdate),
  };
}

const MEETING_TYPES: Record<string, "intro_discovery_call" | "proposal_presentation"> = {
  "intro discovery call": "intro_discovery_call",
  "proposal presentation": "proposal_presentation",
};

const stripHtml = (s: string) =>
  s.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "’").replace(/\s+/g, " ").trim();

/**
 * One logged email, call, meeting or note. "From the client" follows the agreed
 * rule: emails by direction; any call or meeting that has happened counts as
 * client contact; notes only when logged with the dashboard's Log contact.
 * Cancelled meetings are skipped.
 */
export function activityRow(id: string, dealId: string, kind: ActivityKind, p: Props, now: Date) {
  let type: "email" | "call" | "meeting" | "note";
  let direction: "from_client" | "from_flagship" | "unknown" = "unknown";
  let occurred = when(p.hs_timestamp);
  let meetingType: "intro_discovery_call" | "proposal_presentation" | null = null;
  let summary: string | null = null;

  if (kind === "emails") {
    type = "email";
    direction = p.hs_email_direction === "INCOMING_EMAIL" ? "from_client" : "from_flagship";
    summary = text(p.hs_email_subject);
  } else if (kind === "calls") {
    type = "call";
    direction = occurred && new Date(occurred) <= now ? "from_client" : "unknown";
    summary = text(p.hs_call_title);
  } else if (kind === "meetings") {
    if (p.hs_meeting_outcome === "CANCELED") return null;
    type = "meeting";
    occurred = when(p.hs_meeting_start_time) ?? occurred;
    direction = occurred && new Date(occurred) <= now ? "from_client" : "unknown";
    meetingType = MEETING_TYPES[(p.hs_activity_type ?? "").toLowerCase()] ?? null;
    summary = text(p.hs_meeting_title);
  } else {
    type = "note";
    const body = stripHtml(p.hs_note_body ?? "");
    direction = body.startsWith("Client contact on ") ? "from_client" : "unknown";
    summary = body ? body.slice(0, 200) : null;
  }
  if (!occurred) return null;
  return { hubspot_id: id, deal_id: dealId, type, direction, occurred_at: occurred, meeting_type: meetingType, summary };
}

/** Last time the client was heard from, and last time Flagship reached out (past activity only). */
export function contactDates(rows: { direction: string; occurred_at: string }[], now: Date) {
  let client: string | null = null;
  let outreach: string | null = null;
  for (const r of rows) {
    if (new Date(r.occurred_at) > now) continue;
    if (r.direction === "from_client" && (!client || r.occurred_at > client)) client = r.occurred_at;
    if (r.direction === "from_flagship" && (!outreach || r.occurred_at > outreach)) outreach = r.occurred_at;
  }
  return { last_client_contact_at: client, last_outreach_at: outreach };
}
