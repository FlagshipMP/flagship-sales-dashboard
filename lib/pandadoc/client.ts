import "server-only";
import type { PandaDoc } from "./match";

// Talks to PandaDoc with the API key in PANDADOC_API_KEY (Vercel only).

const BASE = "https://api.pandadoc.com/public/v1";

export const pandadocConfigured = () => Boolean(process.env.PANDADOC_API_KEY);

async function pandadoc<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, { headers: { Authorization: `API-Key ${process.env.PANDADOC_API_KEY}` }, cache: "no-store" });
    if (res.ok) return (await res.json()) as T;
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      continue;
    }
    const body = await res.text().catch(() => "");
    let message = body.slice(0, 200);
    try { message = JSON.parse(body).detail ?? JSON.parse(body).message ?? message; } catch {}
    throw new Error(`PandaDoc said ${res.status}: ${message}`);
  }
}

/** Every document in the workspace (100 a page). */
export async function allDocuments(): Promise<PandaDoc[]> {
  const out: PandaDoc[] = [];
  for (let page = 1; page <= 50; page++) {
    const r = await pandadoc<{ results: PandaDoc[] }>(`/documents?count=100&page=${page}&order_by=-date_modified`);
    out.push(...r.results);
    if (r.results.length < 100) break;
  }
  return out;
}

/** One document's details, for the sent and completed dates when the list leaves them out. */
export const documentDetails = (id: string) =>
  pandadoc<{ date_sent?: string | null; date_completed?: string | null }>(`/documents/${id}/details`);
