import { runSync } from "@/lib/sync/route-helper";

// Every night: copy everything again, and remove deals deleted in HubSpot.
export const maxDuration = 800;

export function GET(request: Request) {
  return runSync(request, "nightly");
}
