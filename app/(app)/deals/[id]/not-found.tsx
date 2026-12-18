import Link from "next/link";

export default function DealNotFound() {
  return (
    <div className="mx-auto max-w-md space-y-3 p-10 text-center text-sm text-zinc-600">
      <h1 className="text-base font-semibold text-zinc-900">Deal not found</h1>
      <p>It may have been deleted in HubSpot, or the link is wrong.</p>
      <Link href="/pipeline" className="underline underline-offset-2">Back to the pipeline</Link>
    </div>
  );
}
