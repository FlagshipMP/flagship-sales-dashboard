"use server";

// The deal page opens from the dashboard's copy in Supabase, then asks for this:
// a fresh read of that one deal from HubSpot. Anything that changed lands in
// Supabase, and the page's live listener redraws it.

import { syncDeals } from "@/lib/hubspot/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Skip the HubSpot read if the deal was copied this recently (the minute sync keeps it close). */
const FRESH_MS = 30_000;

export async function refreshDealFromHubSpot(dealId: string): Promise<{ refreshed: boolean }> {
  // Only for signed-in team members: the database returns the deal only if they may read it.
  const supabase = await createClient();
  const { data: deal } = await supabase.from("deals").select("hubspot_id, synced_at").eq("hubspot_id", dealId).maybeSingle();
  if (!deal) return { refreshed: false };
  if (deal.synced_at && Date.now() - new Date(deal.synced_at).getTime() < FRESH_MS) return { refreshed: false };

  const admin = createAdminClient();
  if (!admin || !process.env.HUBSPOT_TOKEN) return { refreshed: false };
  const { data: settings } = await admin.from("app_settings").select("sample_data").maybeSingle();
  if (settings?.sample_data) return { refreshed: false };

  try {
    await syncDeals(admin, [dealId]);
    return { refreshed: true };
  } catch {
    // The page already shows the last copy; the minute sync will try again.
    return { refreshed: false };
  }
}
