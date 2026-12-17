import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allDocuments, documentDetails } from "./client";
import { contractStatus, documentUrl, isContract, matchDeal, type DealForMatch } from "./match";

// Every 15 minutes: copy PandaDoc's contracts into `contracts` and match each
// to a deal by name. PandaDoc stays the source of truth: a contract deleted
// there is removed here.

type Db = SupabaseClient;
const must = <T,>(r: { data: T; error: { message: string } | null }, what: string) => {
  if (r.error) throw new Error(`Couldn't ${what}: ${r.error.message}`);
  return r.data;
};

export async function syncContracts(db: Db) {
  const settings = must(await db.from("app_settings").select("sample_data").maybeSingle(), "read settings") as { sample_data: boolean } | null;
  if (settings?.sample_data) return { skipped: "Sample data is loaded" };

  const docs = (await allDocuments()).filter((d) => isContract(d.name) && !/deleted/i.test(d.status));
  const deals = (must(await db.from("deals").select("hubspot_id, name, contract_url, created_at_hs"), "read deals") as
    { hubspot_id: string; name: string; contract_url: string | null; created_at_hs: string }[])
    .map((d): DealForMatch => ({ id: d.hubspot_id, name: d.name, contractUrl: d.contract_url, createdAt: d.created_at_hs }));
  const known = new Map((must(await db.from("contracts").select("pandadoc_id, sent_at, completed_at"), "read contracts") as
    { pandadoc_id: string; sent_at: string | null; completed_at: string | null }[]).map((c) => [c.pandadoc_id, c]));

  const rows: {
    pandadoc_id: string; deal_id: string | null; name: string; status: string;
    sent_at: string | null; completed_at: string | null; url: string; synced_at: string;
  }[] = [];
  for (const doc of docs) {
    const status = contractStatus(doc.status);
    let sent = doc.date_sent ?? null;
    let completed = doc.date_completed ?? null;
    // The list doesn't always carry the dates: ask once per document, then remember them
    const needsSent = status !== "draft" && status !== "other" && !sent;
    const needsCompleted = status === "completed" && !completed;
    if (needsSent || needsCompleted) {
      const k = known.get(doc.id);
      sent ??= k?.sent_at ?? null;
      completed ??= k?.completed_at ?? null;
      if ((needsSent && !sent) || (needsCompleted && !completed)) {
        const det = await documentDetails(doc.id);
        sent ??= det.date_sent ?? null;
        completed ??= det.date_completed ?? null;
      }
    }
    rows.push({
      pandadoc_id: doc.id, deal_id: matchDeal(doc, deals), name: doc.name, status,
      sent_at: sent, completed_at: status === "completed" ? completed : null,
      url: documentUrl(doc.id), synced_at: new Date().toISOString(),
    });
  }
  if (rows.length) must(await db.from("contracts").upsert(rows), "save contracts");
  const gone = [...known.keys()].filter((id) => !rows.some((r) => r.pandadoc_id === id));
  if (gone.length) must(await db.from("contracts").delete().in("pandadoc_id", gone), "remove deleted contracts");
  return { contracts: rows.length, matched: rows.filter((r) => r.deal_id).length, removed: gone.length };
}

/** Runs the sync with a line in `sync_runs`; skips if the last one is still going. */
export async function recordedContracts(db: Db) {
  const busy = must(await db.from("sync_runs").select("id").eq("kind", "pandadoc").eq("status", "running")
    .gte("started_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(1), "read the sync log") as { id: number }[];
  if (busy.length) return { skipped: "Another PandaDoc check is still running" };
  const start = must(await db.from("sync_runs").insert({ kind: "pandadoc" }).select("id").single(), "start the sync log") as { id: number };
  try {
    const result = await syncContracts(db);
    await db.from("sync_runs").update({ status: "ok", finished_at: new Date().toISOString(), records: "contracts" in result ? result.contracts : 0 }).eq("id", start.id);
    return result;
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await db.from("sync_runs").update({ status: "error", finished_at: new Date().toISOString(), error }).eq("id", start.id);
    throw e;
  }
}
