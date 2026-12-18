"use server";

// Every change made from the dashboard comes through here, never from the browser
// straight to the database. Each one: check the person is a signed-in team member,
// record the request, send it to HubSpot, and only when HubSpot says yes update the
// dashboard's copy. A failure is recorded and shown to the person, never lost.

import { refresh } from "next/cache";
import { getSettings } from "@/lib/data/dashboard";
import { hubspotWriter, type LinkField } from "@/lib/hubspot/writer";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { centralDateString, checkLink, checkNote, contactMoment } from "@/lib/writes/validate";
import { stampText } from "@/lib/writes/audit";

export type WriteResult = { ok: true; warning?: string } | { ok: false; error: string };

const LINK_COLUMNS: Record<LinkField, string> = {
  deck: "proposal_deck_url",
  prepDoc: "proposal_content_doc_url",
  contract: "contract_url",
  preRead: "pre_read_url",
};

const NOT_SET_UP =
  "Saving isn't switched on yet: the server's Supabase secret key needs adding in Vercel. Nothing was changed.";
const VIEW_ONLY = "You have view-only access, so nothing can be changed from your sign-in.";
const MIRROR_LAG = "Saved in HubSpot. The dashboard's copy didn't update, so it may take until the next sync to show.";

/** The signed-in team member, checked by the database (row-level security), or null. */
async function signedInMember() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined)?.toLowerCase();
  if (!email) return null;
  const { data: member } = await supabase
    .from("team_members")
    .select("email, name, hubspot_owner_id, role")
    .eq("email", email)
    .maybeSingle();
  return member as { email: string; name: string; hubspot_owner_id: string | null; role: string } | null;
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type Audit = { actorName: string; field: string; oldValue: string | null; newValue: string | null };

const LINK_LABELS: Record<LinkField, string> = { deck: "Deck link", prepDoc: "Prep doc link", contract: "Contract link", preRead: "Pre-read link" };

/** Records the request, sends it to HubSpot, then runs the copy update. */
async function send(
  admin: Admin,
  request: { kind: string; deal_id: string; task_id?: string; payload: Record<string, unknown>; requested_by: string },
  toHubSpot: () => Promise<string | void>,
  updateCopy: (hubspotId: string | void) => Promise<{ error: { message: string } | null }>,
  audit: Audit,
): Promise<WriteResult> {
  const { data: row, error: logError } = await admin.from("pending_writes").insert(request).select("id").single();
  if (logError) return { ok: false, error: `Couldn't start the save: ${logError.message}. Nothing was changed.` };

  let hubspotId: string | void;
  try {
    hubspotId = await toHubSpot();
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin.from("pending_writes").update({ status: "failed", error: message, finished_at: new Date().toISOString() }).eq("id", row.id);
    return { ok: false, error: `Not saved. ${message}` };
  }

  const { error: copyError } = await updateCopy(hubspotId);
  await admin
    .from("pending_writes")
    .update({ status: "confirmed", hubspot_id: hubspotId || null, error: copyError?.message ?? null, finished_at: new Date().toISOString() })
    .eq("id", row.id);

  // The audit trail, then "Last updated in dashboard by" on the deal in HubSpot.
  // Neither undoes the save if it fails: the change is already in HubSpot.
  const { error: auditError } = await admin.from("audit_log").insert({
    actor_email: request.requested_by, actor_name: audit.actorName, area: "deal", deal_id: request.deal_id,
    field: audit.field, old_value: audit.oldValue, new_value: audit.newValue, write_id: row.id,
  });
  if (auditError) console.error("Couldn't write the audit log:", auditError.message);
  try {
    await hubspotWriter().stampDeal(request.deal_id, stampText(audit, new Date()));
  } catch (e) {
    // Until the HubSpot field exists this fails; the save itself still counts
    console.error("Couldn't set Last updated in dashboard by:", e instanceof Error ? e.message : e);
  }

  refresh();
  return copyError ? { ok: true, warning: MIRROR_LAG } : { ok: true };
}

/** Check off a task, or reopen it. */
export async function setTaskDone(dealId: string, taskId: string, done: boolean): Promise<WriteResult> {
  const member = await signedInMember();
  if (!member) return { ok: false, error: "You're signed out. Refresh the page and sign in again." };
  if (member.role === "viewer") return { ok: false, error: VIEW_ONLY };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: NOT_SET_UP };

  const { data: task } = await admin.from("tasks").select("hubspot_id, deal_id, title, status").eq("hubspot_id", taskId).maybeSingle();
  if (!task || task.deal_id !== dealId) return { ok: false, error: "That task isn't on this deal any more. Refresh the page." };

  const { today } = await getSettings();
  return send(
    admin,
    { kind: done ? "complete_task" : "reopen_task", deal_id: dealId, task_id: taskId, payload: { done }, requested_by: member.email },
    () => hubspotWriter().setTaskDone(taskId, done),
    async () =>
      admin
        .from("tasks")
        .update(
          done
            ? { status: "done", completed_at: today.toISOString(), completed_by_hubspot_id: member.hubspot_owner_id }
            : { status: "open", completed_at: null, completed_by_hubspot_id: null },
        )
        .eq("hubspot_id", taskId),
    {
      actorName: member.name, field: `Task: ${task.title}`,
      oldValue: task.status === "done" ? "Done" : "Open", newValue: done ? "Done" : "Open",
    },
  );
}

/** Save (or clear) one of the deal's links: deck, prep doc, contract or pre-read. */
export async function saveDealLink(dealId: string, field: LinkField, raw: string): Promise<WriteResult> {
  const member = await signedInMember();
  if (!member) return { ok: false, error: "You're signed out. Refresh the page and sign in again." };
  if (member.role === "viewer") return { ok: false, error: VIEW_ONLY };
  if (!(field in LINK_COLUMNS)) return { ok: false, error: "Unknown field." };
  const link = checkLink(raw);
  if (!link.ok) return link;
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: NOT_SET_UP };

  const { data: deal } = await admin
    .from("deals")
    .select("hubspot_id, proposal_deck_url, proposal_content_doc_url, contract_url, pre_read_url")
    .eq("hubspot_id", dealId)
    .maybeSingle();
  if (!deal) return { ok: false, error: "That deal no longer exists. Refresh the page." };
  const oldLink = (deal as Record<string, string | null>)[LINK_COLUMNS[field]] ?? null;

  return send(
    admin,
    { kind: "set_link", deal_id: dealId, payload: { field, url: link.url }, requested_by: member.email },
    () => hubspotWriter().setDealLink(dealId, field, link.url),
    async () => admin.from("deals").update({ [LINK_COLUMNS[field]]: link.url }).eq("hubspot_id", dealId),
    { actorName: member.name, field: LINK_LABELS[field], oldValue: oldLink, newValue: link.url },
  );
}

/** "We heard from the client": a date and a one-line note, saved to HubSpot as a deal note. */
export async function logContact(dealId: string, date: string, rawNote: string): Promise<WriteResult> {
  const member = await signedInMember();
  if (!member) return { ok: false, error: "You're signed out. Refresh the page and sign in again." };
  if (member.role === "viewer") return { ok: false, error: VIEW_ONLY };
  const { today } = await getSettings();
  const when = contactMoment(date, today);
  if (!when.ok) return when;
  const note = checkNote(rawNote);
  if (!note.ok) return note;
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: NOT_SET_UP };

  const { data: deal } = await admin.from("deals").select("hubspot_id, last_client_contact_at").eq("hubspot_id", dealId).maybeSingle();
  if (!deal) return { ok: false, error: "That deal no longer exists. Refresh the page." };

  const body = `Client contact on ${date}, logged from the sales dashboard by ${member.name}: ${note.note}`;
  return send(
    admin,
    { kind: "log_contact", deal_id: dealId, payload: { date, note: note.note }, requested_by: member.email },
    () => hubspotWriter().createDealNote(dealId, when.at, body),
    async (noteId) => {
      const id = noteId || `dashboard-note-${crypto.randomUUID()}`;
      const inserted = await admin.from("activities").insert({
        hubspot_id: id, deal_id: dealId, type: "note", direction: "from_client",
        occurred_at: when.at.toISOString(), summary: note.note,
      });
      if (inserted.error) return inserted;
      // Only move "last heard from the client" forward, never back
      const last = deal.last_client_contact_at ? new Date(deal.last_client_contact_at) : null;
      if (last && last >= when.at) return { error: null };
      return admin.from("deals").update({ last_client_contact_at: when.at.toISOString() }).eq("hubspot_id", dealId);
    },
    {
      actorName: member.name, field: "Client contact logged",
      oldValue: deal.last_client_contact_at ? `Last heard from ${centralDateString(new Date(deal.last_client_contact_at))}` : null,
      newValue: `${date}: ${note.note}`,
    },
  );
}
