const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** $1,210,000 */
export const money = (n: number) => dollars.format(n);

/** $1.21M, $404k, $950 — for tight spaces like chart labels. */
export function moneyShort(n: number) {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `$${+(n / 1_000_000).toFixed(2)}M`;
  if (a >= 1_000) return `$${Math.round(n / 1_000)}k`;
  return `$${Math.round(n)}`;
}

export const percent = (n: number) => `${Math.round(n * 100)}%`;

export const days = (n: number) => `${Math.round(n)} ${Math.round(n) === 1 ? "day" : "days"}`;

export const longDate = (d: Date) =>
  d.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", year: "numeric" });

const LONG_MONTHS: Record<string, string> = {
  Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June",
  Jul: "July", Aug: "August", Sep: "September", Oct: "October", Nov: "November", Dec: "December",
};
export const monthLabelLong = (short: string) => LONG_MONTHS[short] ?? short;

/** Fri, Apr 16, 5:00pm (Central) */
export const shortDateTime = (d: Date) =>
  `${d.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric" })}, ${d
    .toLocaleTimeString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" })
    .replace(" ", "")
    .toLowerCase()}`;

/** Tue, Apr 20 (Central) */
export const shortDate = (d: Date) =>
  d.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric" });
