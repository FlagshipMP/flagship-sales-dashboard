// Dates and months in Flagship's time zone (Central). Months close at
// 12:00am Central on the 1st of the next month.

export const TIME_ZONE = "America/Chicago";
const DAY_MS = 24 * 60 * 60 * 1000;

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23",
});

/** Year, month (1–12) and day of a moment, as a clock in Central time reads it. */
export function centralParts(d: Date) {
  const p: Record<string, number> = {};
  for (const { type, value } of partsFormat.formatToParts(d)) {
    if (type !== "literal") p[type] = Number(value);
  }
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second };
}

/** Minutes Central time is ahead of UTC at a moment (−300 or −360). */
function offsetMinutes(d: Date) {
  const p = centralParts(d);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return (asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60000;
}

/** The moment it is midnight Central on a date. Month may overflow (13 = January next year). */
export function centralMidnight(year: number, month: number, day = 1): Date {
  const guess = Date.UTC(year, month - 1, day);
  let t = guess - offsetMinutes(new Date(guess)) * 60000;
  t = guess - offsetMinutes(new Date(t)) * 60000; // second pass handles daylight-saving edges
  return new Date(t);
}

/** "2027-04" for the Central-time month a moment falls in. */
export function monthKey(d: Date) {
  const { year, month } = centralParts(d);
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** The same moment n calendar months earlier (used for "the last 6 months"). */
export function monthsBefore(d: Date, n: number) {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() - n);
  return r;
}

export function daysBetween(from: Date, to: Date) {
  return (to.getTime() - from.getTime()) / DAY_MS;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function monthLabel(month: number) {
  return MONTH_NAMES[month - 1];
}
