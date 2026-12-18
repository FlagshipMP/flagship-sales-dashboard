// Checks on what's typed on the settings page. Plain functions, so they can be tested.

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/** "$4,700,000", "4700000" or "4.7M" → 4700000. Blank is an error. */
export function parseMoney(raw: FormDataEntryValue | null, what: string): Parsed<number> {
  const text = String(raw ?? "").trim().replace(/[$,\s]/g, "");
  if (!text) return { ok: false, error: `${what} is blank.` };
  const m = /^(\d+(?:\.\d+)?)([kKmM]?)$/.exec(text);
  if (!m) return { ok: false, error: `${what} isn't a dollar amount: "${String(raw).trim()}".` };
  const scale = { "": 1, k: 1_000, m: 1_000_000 }[m[2].toLowerCase() as "" | "k" | "m"];
  return { ok: true, value: Math.round(Number(m[1]) * scale * 100) / 100 };
}

/** Whole days, 0 to 365. Blank means "none" (null). */
export function parseDays(raw: FormDataEntryValue | null, what: string): Parsed<number | null> {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: true, value: null };
  if (!/^\d+$/.test(text) || Number(text) > 365) return { ok: false, error: `${what} must be a whole number of days, 0 to 365, or blank.` };
  return { ok: true, value: Number(text) };
}

/** A year between 2020 and 2100. */
export function parseYear(raw: FormDataEntryValue | null): Parsed<number> {
  const text = String(raw ?? "").trim();
  if (!/^\d{4}$/.test(text) || Number(text) < 2020 || Number(text) > 2100) return { ok: false, error: "The year must be four digits, like 2028." };
  return { ok: true, value: Number(text) };
}

/** Required text, trimmed, up to max characters. */
export function parseText(raw: FormDataEntryValue | null, what: string, max = 200): Parsed<string> {
  const text = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!text) return { ok: false, error: `${what} is blank.` };
  if (text.length > max) return { ok: false, error: `${what} is longer than ${max} characters.` };
  return { ok: true, value: text };
}

/** An email address, lower-cased. Blank means none (null). */
export function parseEmail(raw: FormDataEntryValue | null): Parsed<string | null> {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return { ok: true, value: null };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return { ok: false, error: `"${text}" isn't an email address.` };
  return { ok: true, value: text };
}

/** Lower-case letters, numbers and hyphens from a name: "Mary Ann" → "mary-ann". */
export function slugFrom(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
