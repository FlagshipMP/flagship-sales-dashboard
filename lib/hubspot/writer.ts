import "server-only";
import { hubspot, hubspotConfigured } from "./client";
import { DASHBOARD_STAMP_PROPERTY, LINK_PROPERTIES } from "./map";

// The changes the dashboard makes in HubSpot. Every save goes to HubSpot
// first; the dashboard's own copy is only updated once HubSpot says yes.

export type LinkField = "deck" | "prepDoc" | "contract" | "preRead";

export interface HubSpotWriter {
  /** Mark a task complete, or reopen it. */
  setTaskDone(taskId: string, done: boolean): Promise<void>;
  /** Save (or clear) one of the deal's link fields. */
  setDealLink(dealId: string, field: LinkField, url: string | null): Promise<void>;
  /** Add a note to the deal. Returns the new note's ID. */
  createDealNote(dealId: string, at: Date, body: string): Promise<string>;
  /** Set the deal's "Last updated in dashboard by" field. */
  stampDeal(dealId: string, text: string): Promise<void>;
}

/** Text that makes the stand-in pretend HubSpot refused, so the error message can be tried out. */
export const STAND_IN_FAILURE = "fail-test";

/**
 * Pretends to be HubSpot, for the sample data.
 * Takes about half a second, like a real request, and always says yes, unless
 * the text contains "fail-test".
 */
export const standInWriter: HubSpotWriter = {
  async setTaskDone() {
    await pause();
  },
  async setDealLink(_dealId, _field, url) {
    await pause();
    if (url?.includes(STAND_IN_FAILURE)) throw new Error("HubSpot (stand-in) refused the change. This is the pretend failure.");
  },
  async createDealNote(_dealId, _at, body) {
    await pause();
    if (body.includes(STAND_IN_FAILURE)) throw new Error("HubSpot (stand-in) refused the note. This is the pretend failure.");
    return `sample-note-${crypto.randomUUID()}`;
  },
  async stampDeal() {},
};

const pause = () => new Promise((r) => setTimeout(r, 500));

/** The real thing: changes HubSpot through the API with the service key. */
export const apiWriter: HubSpotWriter = {
  async setTaskDone(taskId, done) {
    await hubspot(`/crm/v3/objects/tasks/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      body: { properties: { hs_task_status: done ? "COMPLETED" : "NOT_STARTED" } },
    });
  },
  async setDealLink(dealId, field, url) {
    await hubspot(`/crm/v3/objects/deals/${encodeURIComponent(dealId)}`, {
      method: "PATCH",
      body: { properties: { [LINK_PROPERTIES[field]]: url ?? "" } },
    });
  },
  async createDealNote(dealId, at, body) {
    const note = await hubspot<{ id: string }>("/crm/v3/objects/notes", {
      method: "POST",
      body: {
        properties: { hs_timestamp: at.toISOString(), hs_note_body: body },
        // 214 = HubSpot's standard "note to deal" link
        associations: [{ to: { id: dealId }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 214 }] }],
      },
    });
    return String(note.id);
  },
  async stampDeal(dealId, text) {
    await hubspot(`/crm/v3/objects/deals/${encodeURIComponent(dealId)}`, {
      method: "PATCH",
      body: { properties: { [DASHBOARD_STAMP_PROPERTY]: text } },
    });
  },
};

const isSample = (id: string) => id.startsWith("sample-");

/**
 * The writer to use. Sample deals and tasks (IDs starting "sample-") always use
 * the stand-in, so they never reach HubSpot. Everything else goes to HubSpot once
 * HUBSPOT_TOKEN is set.
 */
export function hubspotWriter(): HubSpotWriter {
  const real = () => (hubspotConfigured() ? apiWriter : standInWriter);
  return {
    setTaskDone: (taskId, done) => (isSample(taskId) ? standInWriter : real()).setTaskDone(taskId, done),
    setDealLink: (dealId, field, url) => (isSample(dealId) ? standInWriter : real()).setDealLink(dealId, field, url),
    createDealNote: (dealId, at, body) => (isSample(dealId) ? standInWriter : real()).createDealNote(dealId, at, body),
    stampDeal: (dealId, text) => (isSample(dealId) ? standInWriter : real()).stampDeal(dealId, text),
  };
}
