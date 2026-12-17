import "server-only";

// The only place that calls HubSpot's API. Uses the service key in HUBSPOT_TOKEN
// (Vercel only). Waits and retries when HubSpot says "too many requests".

const BASE = "https://api.hubapi.com";

export class HubSpotNotSetUp extends Error {
  constructor() {
    super("HubSpot isn't connected yet: HUBSPOT_TOKEN is missing in Vercel.");
  }
}

export const hubspotConfigured = () => Boolean(process.env.HUBSPOT_TOKEN);

export async function hubspot<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = process.env.HUBSPOT_TOKEN;
  if (!token) throw new HubSpotNotSetUp();
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, {
      method: init.method ?? "GET",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 1000 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, Math.min(wait, 10_000)));
      continue;
    }
    if (!res.ok) {
      let detail = "";
      try {
        const j = (await res.json()) as { message?: string };
        detail = j.message ?? "";
      } catch {}
      throw new Error(`HubSpot said ${res.status}${detail ? `: ${detail}` : ""}`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
}

type Obj = { id: string; properties: Record<string, string | null>; propertiesWithHistory?: Record<string, { value: string; timestamp: string }[]> };

const chunks = <T,>(list: T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

/** Read records by ID, 100 at a time (50 when asking for property history). */
export async function batchRead(type: string, ids: string[], properties: readonly string[], withHistory: string[] = []) {
  const out: Obj[] = [];
  for (const part of chunks([...new Set(ids)], withHistory.length ? 50 : 100)) {
    const r = await hubspot<{ results: Obj[] }>(`/crm/v3/objects/${type}/batch/read`, {
      method: "POST",
      body: { properties, propertiesWithHistory: withHistory.length ? withHistory : undefined, inputs: part.map((id) => ({ id })) },
    });
    out.push(...r.results);
  }
  return out;
}

/** Every record matching the filters (HubSpot search, 200 per page). */
export async function searchAll(type: string, filterGroups: unknown[], properties: readonly string[] = []) {
  const out: Obj[] = [];
  let after: string | undefined;
  do {
    const r = await hubspot<{ results: Obj[]; paging?: { next?: { after: string } } }>(`/crm/v3/objects/${type}/search`, {
      method: "POST",
      body: { filterGroups, properties, limit: 200, after, sorts: [{ propertyName: "hs_object_id", direction: "ASCENDING" }] },
    });
    out.push(...r.results);
    after = r.paging?.next?.after;
    // HubSpot's search stops at 10,000 results; that's far more than Flagship has
  } while (after && out.length < 10_000);
  return out;
}

/** For each deal, the IDs of its associated records of one type. */
export async function associations(fromType: string, ids: string[], toType: string) {
  const map = new Map<string, string[]>();
  for (const part of chunks([...new Set(ids)], 1000)) {
    const r = await hubspot<{ results: { from: { id: string }; to: { toObjectId: number | string }[] }[] }>(
      `/crm/v4/associations/${fromType}/${toType}/batch/read`,
      { method: "POST", body: { inputs: part.map((id) => ({ id })) } },
    );
    for (const row of r.results) map.set(String(row.from.id), row.to.map((t) => String(t.toObjectId)));
  }
  return map;
}

export type Owner = { id: string; email: string | null; firstName: string | null; lastName: string | null; archived: boolean };

/** All HubSpot users who can own records, including deactivated ones. */
export async function allOwners() {
  const out: Owner[] = [];
  for (const archived of [false, true]) {
    let after: string | undefined;
    do {
      const r = await hubspot<{ results: Owner[]; paging?: { next?: { after: string } } }>(
        `/crm/v3/owners?limit=500&archived=${archived}${after ? `&after=${after}` : ""}`,
      );
      out.push(...r.results.map((o) => ({ ...o, id: String(o.id), archived })));
      after = r.paging?.next?.after;
    } while (after);
  }
  return out;
}
