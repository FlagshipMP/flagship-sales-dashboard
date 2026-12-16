// Checks on what people type before anything is sent to HubSpot.

import { centralMidnight, centralParts } from "../rules/time";

export const NOTE_MAX = 200;

/** A link must be a full https:// address. Empty means "clear the field". */
export function checkLink(raw: string): { ok: true; url: string | null } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) return { ok: true, url: null };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, error: "That isn't a web address. Paste the full link, starting with https://" };
  }
  if (url.protocol !== "https:") return { ok: false, error: "The link needs to start with https://" };
  return { ok: true, url: url.toString() };
}

/** "YYYY-MM-DD" for a moment, in Central time (what a date picker shows). */
export function centralDateString(d: Date) {
  const { year, month, day } = centralParts(d);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * The moment to record for "we heard from the client on this date".
 * Today → right now; an earlier date → noon Central that day. No future dates.
 */
export function contactMoment(dateText: string, today: Date): { ok: true; at: Date } | { ok: false; error: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText.trim());
  if (!m) return { ok: false, error: "Pick a date." };
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return { ok: false, error: "That date doesn't exist." };
  const picked = `${m[1]}-${m[2]}-${m[3]}`;
  const todayText = centralDateString(today);
  if (picked > todayText) return { ok: false, error: "The date can't be in the future." };
  if (picked === todayText) return { ok: true, at: today };
  return { ok: true, at: new Date(centralMidnight(year, month, day).getTime() + 12 * 60 * 60 * 1000) };
}

export function checkNote(raw: string): { ok: true; note: string } | { ok: false; error: string } {
  const note = raw.replace(/\s+/g, " ").trim();
  if (!note) return { ok: false, error: "Add a one-line note about the contact." };
  if (note.length > NOTE_MAX) return { ok: false, error: `Keep the note to ${NOTE_MAX} characters (it's ${note.length}).` };
  return { ok: true, note };
}
