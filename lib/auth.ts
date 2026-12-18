import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type TeamMember = {
  id: string;
  slug: string;
  name: string;
  title: string | null;
  email: string;
  /** "viewer" = read only: no buttons, and the server refuses saves. "admin" = member plus the settings page. */
  role: "admin" | "member" | "viewer";
};

/**
 * The signed-in team member. Sends anyone signed out to /login, and anyone
 * signed in but not on the allowlist to /login with an error.
 */
export const getCurrentMember = cache(async function getCurrentMember(): Promise<TeamMember> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined)?.toLowerCase();
  if (!email) redirect("/login");

  // The database only returns this row if the email is allowlisted and active.
  const { data: member } = await supabase
    .from("team_members")
    .select("id, slug, name, title, email, role")
    .eq("email", email)
    .maybeSingle();

  if (!member) redirect("/auth/signout?reason=not_allowed");
  return member as TeamMember;
});

