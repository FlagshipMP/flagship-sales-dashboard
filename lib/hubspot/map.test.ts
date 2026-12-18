import { describe, expect, it } from "vitest";
import { activityRow, clientType, contactDates, dealRow, stageHistory, taskName, taskRow } from "./map";

const stages = new Map([
  ["appointmentscheduled", "target"],
  ["qualifiedtobuy", "new_lead"],
  ["decisionmakerboughtin", "scoping"],
  ["contractsent", "proposal"],
  ["4112670446", "negotiation"],
  ["closedwon", "closed_won"],
  ["closedlost", "closed_lost"],
]);
const now = new Date("2026-12-17T16:00:00Z");

describe("task titles", () => {
  it("matches on the text before ' | '", () => {
    expect(taskName("Follow up if no reply | Kestrel Studio")).toBe("Follow up if no reply");
    expect(taskName("Approve deck | Name | with a bar")).toBe("Approve deck");
  });
  it("reads the old-style titles the workflows used before Dec 2026", () => {
    expect(taskName("Draft contract/SOW:Robles BioCeutics")).toBe("Draft contract and SOW in PandaDoc");
    expect(taskName("Confirm final terms with Fady/MeredithGG Soto Performance Apparel:")).toBe("Confirm final terms");
    expect(taskName("Reply + book intro callDŌSE")).toBe("Reply and book the 60-minute intro discovery call");
    expect(taskName("Follow up on client’s decision:FP Movement")).toBe("Follow up if no reply");
    expect(taskName("Send contract for signature: Amico")).toBe("Send contract through PandaDoc and email, cc Fady");
    expect(taskName("Call the printer")).toBe("Call the printer");
    expect(taskName("  Approve deck  ")).toBe("Approve deck");
  });
  it("reads status, due date and completion", () => {
    const row = taskRow("1", "d1", {
      hs_task_subject: "Approve deck | DŌSE", hs_task_status: "COMPLETED", hs_timestamp: "2026-12-18T13:00:00Z",
      hs_task_completion_date: "1765990800000", hubspot_owner_id: "444467443",
    }, (name) => (name === "Approve deck" ? 13 : null));
    expect(row).toMatchObject({ title: "Approve deck", template_id: 13, status: "done", due_at: "2026-12-18T13:00:00.000Z", owner_hubspot_id: "444467443" });
    expect(row.completed_at).toBe(new Date(1765990800000).toISOString());
    expect(taskRow("2", "d1", { hs_task_subject: "Call the lawyer", hs_task_status: "NOT_STARTED" }, () => null))
      .toMatchObject({ template_id: null, status: "open", completed_at: null, due_at: null });
  });
});

describe("deals", () => {
  it("maps a New Business deal", () => {
    const row = dealRow("376288710373", {
      dealname: "DŌSE", pipeline: "default", dealstage: "contractsent", amount: "105000", client_type: "New",
      lead_source: "Inbound - Direct Email", hubspot_owner_id: "171692092", createdate: "2026-11-24T20:38:43.084Z",
      hs_v2_date_entered_current_stage: "2026-12-15T18:41:32.699Z", proposal_deck_link: "https://www.figma.com/deck/x", contract_link: "",
    }, stages);
    expect(row).toMatchObject({
      name: "DŌSE", pipeline: "new_business", stage: "proposal", amount: 105000, client_type: "new",
      proposal_deck_url: "https://www.figma.com/deck/x", contract_url: null, stage_entered_at: "2026-12-15T18:41:32.699Z",
    });
  });
  it("treats a blank Amount as blank, not $0", () => {
    expect(dealRow("1", { dealname: "X", pipeline: "default", dealstage: "qualifiedtobuy", amount: "" }, stages)?.amount).toBeNull();
  });
  it("keeps Nurture deals without a stage, and skips other pipelines", () => {
    expect(dealRow("1", { dealname: "N", pipeline: "2478723795", dealstage: "4112666347" }, stages)).toMatchObject({ pipeline: "nurture", stage: null });
    expect(dealRow("1", { dealname: "Z", pipeline: "999", dealstage: "x" }, stages)).toBeNull();
  });
  it("reads the three Client type labels", () => {
    expect(clientType("Returning (less than 6 months since last SOW)")).toBe("returning");
    expect(clientType("Reactivated (more than 6 months since last SOW)")).toBe("reactivated");
    expect(clientType("New")).toBe("new");
    expect(clientType(null)).toBeNull();
  });
});

describe("stage history", () => {
  it("builds entered/exited from HubSpot's history, oldest first, merging repeats", () => {
    const rows = stageHistory("d", [
      { value: "contractsent", timestamp: "2026-12-15T18:41:32Z" },
      { value: "decisionmakerboughtin", timestamp: "2026-12-03T20:52:00Z" },
      { value: "decisionmakerboughtin", timestamp: "2026-12-02T10:00:00Z" },
      { value: "qualifiedtobuy", timestamp: "2026-11-24T20:38:43Z" },
    ], stages);
    expect(rows.map((r) => [r.stage, r.exited_at !== null])).toEqual([["new_lead", true], ["scoping", true], ["proposal", false]]);
    expect(rows[1]).toMatchObject({ entered_at: "2026-12-02T10:00:00.000Z", exited_at: "2026-12-15T18:41:32.000Z" });
  });
});

describe("activity", () => {
  it("tells client emails from Flagship emails", () => {
    expect(activityRow("1", "d", "emails", { hs_timestamp: "2026-12-10T10:00:00Z", hs_email_direction: "INCOMING_EMAIL", hs_email_subject: "Re: proposal" }, now))
      .toMatchObject({ type: "email", direction: "from_client", summary: "Re: proposal" });
    expect(activityRow("1", "d", "emails", { hs_timestamp: "2026-12-10T10:00:00Z", hs_email_direction: "EMAIL" }, now)?.direction).toBe("from_flagship");
  });
  it("counts meetings that happened as client contact, reads the meeting type, and skips cancelled ones", () => {
    const held = activityRow("1", "d", "meetings", { hs_timestamp: "2026-12-01T10:00:00Z", hs_meeting_start_time: "2026-12-02T15:00:00Z", hs_activity_type: "Intro Discovery Call" }, now);
    expect(held).toMatchObject({ direction: "from_client", meeting_type: "intro_discovery_call", occurred_at: "2026-12-02T15:00:00.000Z" });
    const upcoming = activityRow("2", "d", "meetings", { hs_meeting_start_time: "2026-12-20T15:00:00Z", hs_activity_type: "Proposal Presentation" }, now);
    expect(upcoming).toMatchObject({ direction: "unknown", meeting_type: "proposal_presentation" });
    expect(activityRow("3", "d", "meetings", { hs_meeting_start_time: "2026-12-02T15:00:00Z", hs_meeting_outcome: "CANCELED" }, now)).toBeNull();
  });
  it("counts only Log contact notes as client contact", () => {
    expect(activityRow("1", "d", "notes", { hs_timestamp: "2026-12-10T18:00:00Z", hs_note_body: "<p>Client contact on Dec 10, logged from the sales dashboard by Meredith: called</p>" }, now)?.direction).toBe("from_client");
    expect(activityRow("1", "d", "notes", { hs_timestamp: "2026-12-10T18:00:00Z", hs_note_body: "<p>Internal note</p>" }, now))
      .toMatchObject({ direction: "unknown", summary: "Internal note" });
  });
  it("works out last client contact and last outreach, ignoring the future", () => {
    expect(contactDates([
      { direction: "from_client", occurred_at: "2026-12-10T10:00:00.000Z" },
      { direction: "from_client", occurred_at: "2026-12-20T10:00:00.000Z" },
      { direction: "from_flagship", occurred_at: "2026-12-12T10:00:00.000Z" },
      { direction: "unknown", occurred_at: "2026-12-16T10:00:00.000Z" },
    ], now)).toEqual({ last_client_contact_at: "2026-12-10T10:00:00.000Z", last_outreach_at: "2026-12-12T10:00:00.000Z" });
  });
});
