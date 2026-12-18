import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { hubspotConfigured } from "@/lib/hubspot/client";
import { fullSync, quickSync, recorded } from "@/lib/hubspot/sync";
import { closeMonths } from "./month-close";

// Shared by the two sync endpoints. Vercel's scheduler calls them with
// "Authorization: Bearer <CRON_SECRET>"; anyone else is turned away.

export async function runSync(request: Request, kind: "quick" | "nightly") {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: secret ? "Not allowed" : "CRON_SECRET isn't set in Vercel" }, { status: 401 });
  }
  const db = createAdminClient();
  if (!db) return Response.json({ error: "SUPABASE_SECRET_KEY isn't set in Vercel" }, { status: 500 });
  if (!hubspotConfigured()) return Response.json({ error: "HUBSPOT_TOKEN isn't set in Vercel" }, { status: 500 });
  try {
    const result = await recorded(db, kind, () => (kind === "quick" ? quickSync(db) : fullSync(db)));
    // Skipped runs (sample data loaded, or another sync running) don't close months
    if (kind === "quick" || "skipped" in result) return Response.json(result);
    // Nightly, after the copy is fresh: lock any month that has closed
    try {
      return Response.json({ ...result, ...(await closeMonths(db)) });
    } catch (e) {
      return Response.json({ ...result, monthCloseError: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
