import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function signOut(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const reason = request.nextUrl.searchParams.get("reason");
  const target = reason === "not_allowed" ? "/login?error=not_allowed" : "/login";
  return NextResponse.redirect(new URL(target, request.nextUrl.origin), { status: 303 });
}

export const GET = signOut;
export const POST = signOut;
