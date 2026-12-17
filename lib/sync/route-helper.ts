import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { hubspotConfigured } from "@/lib/hubspot/client";
import { fullSync, quickSync, recorded } from "@/lib/hubspot/sync";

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
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
