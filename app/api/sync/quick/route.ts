import { runSync } from "@/lib/sync/route-helper";

// Every minute: copy what changed in HubSpot since the last run.
export const maxDuration = 300;

export function GET(request: Request) {
  return runSync(request, "quick");
}
