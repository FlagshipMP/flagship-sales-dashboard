// Wording for the audit trail and HubSpot's "Last updated in dashboard by" field.

import { shortDateTime } from "../format";

/** "Morgan, Fri, Dec 18, 11:20am: Task: Approve deck → Done" (at most 250 characters). */
export function stampText(a: { actorName: string; field: string; newValue: string | null }, at: Date) {
  const text = `${a.actorName}, ${shortDateTime(at)}: ${a.field}${a.newValue ? ` → ${a.newValue}` : " cleared"}`;
  return text.length > 250 ? `${text.slice(0, 249)}…` : text;
}
