"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export function SignInButton() {
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    await createClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // Only show flagship.agency accounts in Google's picker.
        queryParams: { hd: "flagship.agency", prompt: "select_account" },
      },
    });
  }

  return (
    <button
      onClick={signIn}
      disabled={busy}
      className="w-full rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60"
    >
      {busy ? "Opening Google…" : "Sign in with Google"}
    </button>
  );
}
