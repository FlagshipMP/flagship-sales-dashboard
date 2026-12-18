import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allOwners, associations, batchRead, hubspot, searchAll } from "./client";
import {
  ACTIVITY_PROPERTIES, type ActivityKind, DEAL_PROPERTIES, PIPELINES, TASK_PROPERTIES,
  activityRow, contactDates, dealRow, stageHistory, taskRow,
} from "./map";

// Copies HubSpot into Supabase. HubSpot stays the source of truth: for each deal
// it syncs, the deal's tasks, activity, contacts and stage history are replaced
// with what HubSpot has now.
//
//   quickSync: every minute, only what changed since the last run
//   fullSync:  every night (and the very first time), everything

type Db = SupabaseClient;

const must = <T,>(r: { data: T; error: { message: string } | null }, what: string) => {
  if (r.error) throw new Error(`Couldn't ${what}: ${r.error.message}`);
  return r.data;
};

async function sampleDataLoaded(db: Db) {
  const s = must(await db.from("app_settings").select("sample_data").maybeSingle(), "read settings");
  return Boolean((s as { sample_data: boolean } | null)?.sample_data);
}

export async function syncOwners(db: Db) {
  const owners = await allOwners();
  const byId = new Map<string, (typeof owners)[number]>();
  for (const o of owners) if (!byId.has(o.id) || !o.archived) byId.set(o.id, o);
  const rows = [...byId.values()].map((o) => ({
    hubspot_owner_id: o.id, first_name: o.firstName, last_name: o.lastName,
    email: o.email?.toLowerCase() ?? null, active: !o.archived, synced_at: new Date().toISOString(),
  }));
  if (rows.length) must(await db.from("owners").upsert(rows), "save HubSpot users");
  // Link each team member to their HubSpot user by email
  const team = must(await db.from("team_members").select("slug, email, hubspot_owner_id"), "read the team") as
    { slug: string; email: string | null; hubspot_owner_id: string | null }[];
  for (const m of team) {
    const match = m.email ? rows.find((r) => r.email === m.email) : undefined;
    if (match && m.hubspot_owner_id !== match.hubspot_owner_id)
      must(await db.from("team_members").update({ hubspot_owner_id: match.hubspot_owner_id }).eq("slug", m.slug), "link a team member");
  }
  return rows.length;
}

/**
 * Each stage's win probability from HubSpot's pipeline settings, for the
 * weighted pipeline. If HubSpot can't be read, the last values are kept.
 */
export async function syncStageProbabilities(db: Db) {
  try {
    const pipeline = await hubspot<{ stages: { id: string; metadata?: { probability?: string } }[] }>(
      "/crm/v3/pipelines/deals/default",
    );
    for (const st of pipeline.stages) {
      const p = Number(st.metadata?.probability);
      if (st.metadata?.probability === undefined || !Number.isFinite(p) || p < 0 || p > 1) continue;
      must(await db.from("stages").update({ probability: p }).eq("hubspot_stage_id", st.id), "save stage probabilities");
    }
  } catch (e) {
    console.error("Couldn't copy stage probabilities from HubSpot", e);
  }
}

/** Copy these deals (and everything attached to them) from HubSpot. */
export async function syncDeals(db: Db, dealIds: string[], now = new Date()) {
  if (!dealIds.length) return 0;

  const stages = must(await db.from("stages").select("key, hubspot_stage_id"), "read stages") as { key: string; hubspot_stage_id: string | null }[];
  const stageKeyById = new Map(stages.filter((s) => s.hubspot_stage_id).map((s) => [s.hubspot_stage_id!, s.key]));
  const templates = must(await db.from("task_templates").select("id, stage, title"), "read stage tasks") as { id: number; stage: string; title: string }[];

  const deals = await batchRead("deals", dealIds, DEAL_PROPERTIES, ["dealstage"]);
  const found = new Set(deals.map((d) => d.id));
  const gone = dealIds.filter((id) => !found.has(id));

  const ids = deals.map((d) => d.id);
  const [companyIds, contactIds, taskIds, ...activityIds] = await Promise.all([
    associations("deals", ids, "companies"),
    associations("deals", ids, "contacts"),
    associations("deals", ids, "tasks"),
    ...(Object.keys(ACTIVITY_PROPERTIES) as ActivityKind[]).map((k) => associations("deals", ids, k)),
  ]);
  const kinds = Object.keys(ACTIVITY_PROPERTIES) as ActivityKind[];
  const flat = (m: Map<string, string[]>) => [...m.values()].flat();

  const [companies, contacts, tasks, ...activities] = await Promise.all([
    batchRead("companies", flat(companyIds), ["name", "domain"]),
    batchRead("contacts", flat(contactIds), ["firstname", "lastname", "jobtitle", "email", "notes_last_contacted"]),
    batchRead("tasks", flat(taskIds), TASK_PROPERTIES),
    ...kinds.map((k, i) => batchRead(k, flat(activityIds[i]), ACTIVITY_PROPERTIES[k])),
  ]);
  const byId = <T extends { id: string },>(list: T[]) => new Map(list.map((x) => [x.id, x]));
  const companyById = byId(companies);
  const contactById = byId(contacts);
  const taskById = byId(tasks);
  const activityById = activities.map(byId);

  // Companies and contacts first: deals point at them
  const stamp = now.toISOString();
  if (companies.length)
    must(await db.from("companies").upsert(companies.map((c) => ({
      hubspot_id: c.id, name: c.properties.name ?? null, domain: c.properties.domain ?? null, synced_at: stamp,
    }))), "save companies");
  if (contacts.length)
    must(await db.from("contacts").upsert(contacts.map((c) => ({
      hubspot_id: c.id, first_name: c.properties.firstname ?? null, last_name: c.properties.lastname ?? null,
      title: c.properties.jobtitle ?? null, email: c.properties.email ?? null,
      last_contacted_at: c.properties.notes_last_contacted ? new Date(c.properties.notes_last_contacted).toISOString() : null,
      synced_at: stamp,
    }))), "save contacts");

  // Every HubSpot user a deal or task points at must be known first
  const ownerIds = new Set<string>();
  for (const d of deals) if (d.properties.hubspot_owner_id) ownerIds.add(d.properties.hubspot_owner_id);
  for (const t of tasks) if (t.properties.hubspot_owner_id) ownerIds.add(t.properties.hubspot_owner_id);
  const known = new Set((must(await db.from("owners").select("hubspot_owner_id").in("hubspot_owner_id", [...ownerIds]), "read owners") as
    { hubspot_owner_id: string }[]).map((o) => o.hubspot_owner_id));
  if ([...ownerIds].some((id) => !known.has(id))) {
    await syncOwners(db);
    const again = new Set((must(await db.from("owners").select("hubspot_owner_id").in("hubspot_owner_id", [...ownerIds]), "read owners") as
      { hubspot_owner_id: string }[]).map((o) => o.hubspot_owner_id));
    for (const id of ownerIds) if (!again.has(id)) known.delete(id);
    for (const id of again) known.add(id);
  }
  const owner = (id: string | null) => (id && known.has(id) ? id : null);

  const keep: string[] = [];
  const drop: string[] = [...gone];
  for (const d of deals) {
    const row = dealRow(d.id, d.properties, stageKeyById);
    if (!row) {
      drop.push(d.id);
      continue;
    }
    keep.push(d.id);
    const history = stageHistory(d.id, d.propertiesWithHistory?.dealstage ?? [], stageKeyById);

    // Which SOP task a title is. "Follow up if no reply" is in two stages, so a
    // task belongs to the stage the deal was in when HubSpot created it.
    const stageAt = (at: string | null) => {
      if (!at) return row.stage;
      const h = [...history].reverse().find((x) => x.entered_at <= at);
      return h?.stage ?? row.stage;
    };
    const templateIdFor = (name: string, createdAt: string | null) => {
      const matches = templates.filter((t) => t.title === name);
      if (matches.length <= 1) return matches[0]?.id ?? null;
      const st = stageAt(createdAt);
      return (matches.find((t) => t.stage === st) ?? matches[0]).id;
    };

    const taskRows = (taskIds.get(d.id) ?? [])
      .map((id) => taskById.get(id))
      .filter((t) => !!t)
      .map((t) => ({ ...taskRow(t.id, d.id, t.properties, templateIdFor), synced_at: stamp }))
      .map((t) => ({ ...t, owner_hubspot_id: owner(t.owner_hubspot_id) }));
    const activityRows = kinds.flatMap((k, i) =>
      (activityIds[i].get(d.id) ?? [])
        .map((id) => activityById[i].get(id))
        .filter((a) => !!a)
        .map((a) => activityRow(a.id, d.id, k, a.properties, now))
        .filter((a) => !!a),
    );
    const dealContacts = (contactIds.get(d.id) ?? []).filter((id) => contactById.has(id));
    const company = (companyIds.get(d.id) ?? []).find((id) => companyById.has(id)) ?? null;

    must(await db.from("deals").upsert({
      ...row,
      owner_hubspot_id: owner(row.owner_hubspot_id),
      company_hubspot_id: company,
      stage_entered_at: row.stage_entered_at ?? history[history.length - 1]?.entered_at ?? null,
      ...contactDates(activityRows, now),
      synced_at: stamp,
    }), `save deal ${row.name}`);

    must(await db.from("deal_stage_history").delete().eq("deal_id", d.id), "clear stage history");
    if (history.length) must(await db.from("deal_stage_history").insert(history), "save stage history");

    must(await db.from("deal_contacts").delete().eq("deal_id", d.id), "clear deal contacts");
    if (dealContacts.length) must(await db.from("deal_contacts").insert(dealContacts.map((c) => ({ deal_id: d.id, contact_id: c }))), "save deal contacts");

    // Tasks: open ones clear "completed by"; done ones keep who ticked it on the dashboard
    const open = taskRows.filter((t) => t.status === "open").map((t) => ({ ...t, completed_by_hubspot_id: null }));
    const done = taskRows.filter((t) => t.status === "done");
    if (open.length) must(await db.from("tasks").upsert(open), "save tasks");
    if (done.length) must(await db.from("tasks").upsert(done), "save tasks");
    await removeOthers(db, "tasks", d.id, taskRows.map((t) => t.hubspot_id));

    if (activityRows.length) must(await db.from("activities").upsert(activityRows.map((a) => ({ ...a, synced_at: stamp }))), "save activity");
    await removeOthers(db, "activities", d.id, activityRows.map((a) => a.hubspot_id));
  }

  // Deals deleted in HubSpot, or moved to a pipeline the dashboard doesn't show
  const realDrop = drop.filter((id) => !id.startsWith("sample-"));
  if (realDrop.length) must(await db.from("deals").delete().in("hubspot_id", realDrop), "remove deleted deals");
  return keep.length;
}

async function removeOthers(db: Db, table: "tasks" | "activities", dealId: string, keepIds: string[]) {
  let q = db.from(table).delete().eq("deal_id", dealId);
  if (keepIds.length) q = q.not("hubspot_id", "in", `(${keepIds.map((id) => `"${id}"`).join(",")})`);
  must(await q, `tidy ${table}`);
}

const PIPELINE_FILTER = [{ filters: [{ propertyName: "pipeline", operator: "IN", values: Object.keys(PIPELINES) }] }];

/** Everything, from scratch. Also removes deals that no longer exist in HubSpot. */
export async function fullSync(db: Db) {
  if (await sampleDataLoaded(db)) return { skipped: "Sample data is still loaded" as const };
  const started = new Date();
  await syncOwners(db);
  await syncStageProbabilities(db);
  const ids = (await searchAll("deals", PIPELINE_FILTER)).map((d) => d.id);
  let count = 0;
  for (let i = 0; i < ids.length; i += 50) count += await syncDeals(db, ids.slice(i, i + 50), started);

  const existing = must(await db.from("deals").select("hubspot_id"), "read deals") as { hubspot_id: string }[];
  const live = new Set(ids);
  const stale = existing.map((d) => d.hubspot_id).filter((id) => !live.has(id) && !id.startsWith("sample-"));
  for (let i = 0; i < stale.length; i += 200) must(await db.from("deals").delete().in("hubspot_id", stale.slice(i, i + 200)), "remove deleted deals");

  must(await db.from("sync_state").update({ last_full_at: started.toISOString(), last_quick_until: started.toISOString() }).eq("id", true), "save sync progress");
  return { deals: count };
}

/**
 * Only what changed since the last run: deals edited, and deals whose tasks,
 * emails, calls, meetings or notes changed. Runs a full sync the first time.
 */
export async function quickSync(db: Db) {
  if (await sampleDataLoaded(db)) return { skipped: "Sample data is still loaded" as const };
  const state = must(await db.from("sync_state").select("last_quick_until, last_full_at").maybeSingle(), "read sync progress") as
    { last_quick_until: string | null; last_full_at: string | null } | null;
  if (!state?.last_full_at || !state.last_quick_until) return { first: true, ...(await fullSync(db)) };

  const started = new Date();
  // Look back 2 minutes further than needed: HubSpot's search can lag a little
  const since = String(new Date(state.last_quick_until).getTime() - 120_000);
  const changed = (prop: string) => [{ filters: [{ propertyName: prop, operator: "GTE", value: since }] }];

  const deals = await searchAll("deals", [{ filters: [
    { propertyName: "hs_lastmodifieddate", operator: "GTE", value: since },
    { propertyName: "pipeline", operator: "IN", values: Object.keys(PIPELINES) },
  ] }]);
  const ids = new Set(deals.map((d) => d.id));
  for (const type of ["tasks", ...Object.keys(ACTIVITY_PROPERTIES)]) {
    const recs = await searchAll(type, changed("hs_lastmodifieddate"));
    if (!recs.length) continue;
    for (const list of (await associations(type, recs.map((r) => r.id), "deals")).values()) for (const id of list) ids.add(id);
  }

  // Deals the dashboard has never seen, in other pipelines, are filtered out by syncDeals
  const count = await syncDeals(db, [...ids], started);
  must(await db.from("sync_state").update({ last_quick_until: started.toISOString() }).eq("id", true), "save sync progress");
  return { deals: count };
}

/** Records a run in sync_runs, so problems show up in one place. */
export async function recorded<T extends object>(db: Db, kind: "quick" | "nightly", run: () => Promise<T>): Promise<T | { skipped: string }> {
  // Don't start while another run is still going (runs older than 10 minutes are treated as crashed)
  const busy = must(await db.from("sync_runs").select("id").in("kind", ["quick", "nightly"]).eq("status", "running")
    .gte("started_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(1), "read the sync log") as { id: number }[];
  if (busy.length) return { skipped: "Another sync is still running" } as T | { skipped: string };
  const start = must(await db.from("sync_runs").insert({ kind }).select("id").single(), "start the sync log") as { id: number };
  try {
    const result = await run();
    const records = "deals" in result ? Number((result as { deals: number }).deals) : 0;
    await db.from("sync_runs").update({ status: "ok", finished_at: new Date().toISOString(), records }).eq("id", start.id);
    return result;
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await db.from("sync_runs").update({ status: "error", finished_at: new Date().toISOString(), error }).eq("id", start.id);
    throw e;
  }
}
