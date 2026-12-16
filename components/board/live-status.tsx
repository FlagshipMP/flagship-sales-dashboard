"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

// Tables whose changes should refresh the dashboard (they're in the realtime publication).
const TABLES = ["deals", "tasks", "activities", "contracts", "deal_stage_history"];

/**
 * Listens for database changes and re-draws the page within a second or two.
 * The page itself is drawn on the server, so a refresh re-reads everything
 * and every number (tiles and board) stays consistent.
 */
export function LiveStatus() {
  const router = useRouter();
  const [state, setState] = useState<"connecting" | "live" | "offline">("connecting");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    let offlineTimer: ReturnType<typeof setTimeout> | null = null;

    (async () => {
      // Realtime only sends rows the signed-in user is allowed to read, so it needs their session.
      const { data } = await supabase.auth.getSession();
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;

      channel = supabase.channel("dashboard");
      for (const table of TABLES) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
          // Many rows can change at once (e.g. a sync); wait for a quiet moment, then refresh once.
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => router.refresh(), 400);
        });
      }
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (offlineTimer) clearTimeout(offlineTimer);
          offlineTimer = null;
          setState("live");
          router.refresh(); // catch anything that changed while connecting
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          // The connection often drops for a moment and comes back by itself;
          // only say "not live" if it stays down.
          setState("connecting");
          if (!offlineTimer) offlineTimer = setTimeout(() => setState("offline"), 10_000);
        }
      });
    })();

    return () => {
      cancelled = true;
      if (offlineTimer) clearTimeout(offlineTimer);
      if (timer.current) clearTimeout(timer.current);
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  const label = { connecting: "Connecting…", live: "Live", offline: "Not live: refresh the page" }[state];
  const dot = { connecting: "bg-zinc-400", live: "bg-emerald-500", offline: "bg-red-500" }[state];
  return (
    <span className="flex items-center gap-1.5 text-xs text-zinc-500" role="status">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
      {label}
    </span>
  );
}
