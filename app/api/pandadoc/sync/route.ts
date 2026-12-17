import { createAdminClient } from "@/lib/supabase/admin";
import { pandadocConfigured } from "@/lib/pandadoc/client";
import { recordedContracts } from "@/lib/pandadoc/sync";

// Every 15 minutes: copy contract status from PandaDoc. Vercel's scheduler
// calls it with "Authorization: Bearer <CRON_SECRET>".
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: secret ? "Not allowed" : "CRON_SECRET isn't set in Vercel" }, { status: 401 });
  }
  const db = createAdminClient();
  if (!db) return Response.json({ error: "SUPABASE_SECRET_KEY isn't set in Vercel" }, { status: 500 });
  if (!pandadocConfigured()) return Response.json({ error: "PANDADOC_API_KEY isn't set in Vercel" }, { status: 500 });
  try {
    return Response.json(await recordedContracts(db));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
