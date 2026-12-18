const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** $1,210,000 */
export const money = (n: number) => dollars.format(n);

/**
 * The dashboard's number format: $3.50M (millions to two decimals, i.e. to
 * the nearest ten thousand), $821K, $950. Exact amounts (money) stay where
 * people type or check a figure: deal and settings pages, the chart's table.
 */
export function moneyShort(n: number) {
  const parts = moneyParts(n);
  return `${parts.sign}$${parts.number}${parts.unit}`;
}

/** moneyShort in pieces, so the "$" and "M" can be drawn smaller than the number. */
export function moneyParts(n: number) {
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (Math.round(a / 1_000) >= 1_000) return { sign, number: (a / 1_000_000).toFixed(2), unit: "M" };
  if (Math.round(a) >= 1_000) return { sign, number: String(Math.round(a / 1_000)), unit: "K" };
  return { sign, number: String(Math.round(a)), unit: "" };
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
