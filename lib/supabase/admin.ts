import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Supabase with the server's secret key: can write, and ignores row-level security.
 * Server code only, and only after checking the person is a signed-in team member.
 * Returns null when the secret key isn't set up yet.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return null;
  return createClient(supabaseEnv().url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
