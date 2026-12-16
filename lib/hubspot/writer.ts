import "server-only";

// The three changes the dashboard makes in HubSpot. Every save goes to HubSpot
// first; the dashboard's own copy is only updated once HubSpot says yes.

export type LinkField = "deck" | "prepDoc" | "contract" | "preRead";

export interface HubSpotWriter {
  /** Mark a task complete, or reopen it. */
  setTaskDone(taskId: string, done: boolean): Promise<void>;
  /** Save (or clear) one of the deal's link fields. */
  setDealLink(dealId: string, field: LinkField, url: string | null): Promise<void>;
  /** Add a note to the deal. Returns the new note's ID. */
  createDealNote(dealId: string, at: Date, body: string): Promise<string>;
}

/** Text that makes the stand-in pretend HubSpot refused, so the error message can be tried out. */
export const STAND_IN_FAILURE = "fail-test";

/**
 * Pretends to be HubSpot until the private app exists (milestone 3.2 replaces it).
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
};

const pause = () => new Promise((r) => setTimeout(r, 500));

/** The writer to use. Only the stand-in exists until the HubSpot token arrives. */
export function hubspotWriter(): HubSpotWriter {
  return standInWriter;
}
