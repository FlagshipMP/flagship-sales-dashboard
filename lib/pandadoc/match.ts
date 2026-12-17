// Pure rules for turning PandaDoc documents into contract rows and matching
// them to deals by name. No network here, so it can be tested on its own.

export type PandaDoc = {
  id: string;
  name: string;
  status: string; // "document.viewed" in the API, "Viewed" elsewhere
  date_sent?: string | null;
  date_completed?: string | null;
};

export type DealForMatch = { id: string; name: string; contractUrl: string | null; createdAt: string };

export const documentUrl = (id: string) => `https://app.pandadoc.com/a/#/documents/${id}`;

/** PandaDoc status → the dashboard's five. */
export function contractStatus(status: string): "draft" | "sent" | "viewed" | "completed" | "other" {
  const s = status.toLowerCase().replace(/^document\./, "");
  return s === "draft" || s === "sent" || s === "viewed" || s === "completed" ? s : "other";
}

/** Contracts only: agreements, MSAs and SOWs. NDAs and blank templates are left out. */
export function isContract(name: string) {
  if (/\bnda\b|template|clientname|otherpartyname/i.test(name)) return false;
  return /master service|\bmsa\b|\bsow\b|statement of work|agreement/i.test(name);
}

/** Lower case, accents and punctuation removed: "DŌSE" → "dose", "GG Soto" → "ggsoto". */
export const squash = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const GENERIC = new Set([
  "flagship", "flagshipinc", "msa", "sow", "msasow", "msaandsow", "signed",
  "masterserviceagreement", "masterservicesagreement", "masterserviceagreementandsow", "statementofwork",
]);
const MONTHS = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\b|\b20\d\d\b/gi;

/** The pieces of a document name that could be the client: split on | _ – — and " - ". */
export function clientParts(name: string) {
  return name
    .split(/\||_|–|—| - /)
    .map((p) => squash(p.replace(MONTHS, "")))
    .filter((p) => p.length >= 3 && !GENERIC.has(p));
}

/** How well a document name fits a deal name: 0 = no match, higher = better. */
export function matchScore(docName: string, dealName: string) {
  const deal = squash(dealName);
  const dealHead = squash(dealName.split(" - ")[0]); // "Christine Beebe - Beverage Brand" → "christinebeebe"
  let best = 0;
  for (const part of clientParts(docName)) {
    for (const d of new Set([deal, dealHead])) {
      if (d.length < 3) continue;
      if (part === d) best = Math.max(best, 1000 + d.length);
      else if (d.length >= 4 && part.startsWith(d)) best = Math.max(best, d.length); // "camlimsasow11" ↔ "camli"
      else if (part.length >= 4 && d.startsWith(part)) best = Math.max(best, part.length); // "ggsoto" ↔ "ggsotoperformanceapparel"
    }
  }
  return best;
}

/** Which deal a document belongs to: a Contract link that points at it wins, else the best name match. */
export function matchDeal(doc: PandaDoc, deals: DealForMatch[]): string | null {
  const linked = deals.find((d) => d.contractUrl?.includes(doc.id));
  if (linked) return linked.id;
  let best: { id: string; score: number; createdAt: string } | null = null;
  for (const d of deals) {
    const score = matchScore(doc.name, d.name);
    if (!score) continue;
    if (!best || score > best.score || (score === best.score && d.createdAt > best.createdAt)) best = { id: d.id, score, createdAt: d.createdAt };
  }
  return best?.id ?? null;
}
