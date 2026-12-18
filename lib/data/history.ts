import "server-only";
import { createClient } from "@/lib/supabase/server";

// The audit trail: every change saved from the dashboard, newest first.

export type Change = { id: number; at: Date; who: string; field: string; oldValue: string | null; newValue: string | null };

type Row = { id: number; at: string; actor_name: string; field: string; old_value: string | null; new_value: string | null };
const toChange = (r: Row): Change => ({
  id: r.id, at: new Date(r.at), who: r.actor_name, field: r.field, oldValue: r.old_value, newValue: r.new_value,
});

/** Changes made to one deal from the dashboard. */
export async function getDealHistory(dealId: string, limit = 100): Promise<Change[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_log")
    .select("id, at, actor_name, field, old_value, new_value")
    .eq("deal_id", dealId)
    .order("at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Couldn't read the deal's history: ${error.message}`);
  return (data as Row[]).map(toChange);
}

/** Recent changes to the settings. */
export async function getSettingsHistory(limit = 50): Promise<Change[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_log")
    .select("id, at, actor_name, field, old_value, new_value")
    .eq("area", "settings")
    .order("at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Couldn't read the settings history: ${error.message}`);
  return (data as Row[]).map(toChange);
}
