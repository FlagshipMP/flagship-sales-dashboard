"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { refreshDealFromHubSpot } from "@/app/actions/refresh";

/**
 * Shown on the deal page. After the page opens from the dashboard's copy, reads
 * the deal from HubSpot in the background and redraws the page if anything changed.
 */
export function RefreshFromHubSpot({ dealId, syncedAt }: { dealId: string; syncedAt: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "done">("checking");

  useEffect(() => {
    let cancelled = false;
    refreshDealFromHubSpot(dealId)
      .then((r) => {
        if (cancelled) return;
        setState("done");
        if (r.refreshed) router.refresh();
      })
      .catch(() => !cancelled && setState("done"));
    return () => {
      cancelled = true;
    };
  }, [dealId, router]);

  return (
    <span className="text-xs text-zinc-400" aria-live="polite">
      {state === "checking" ? "Checking HubSpot for changes…" : syncedAt ? "Up to date with HubSpot" : null}
    </span>
  );
}
