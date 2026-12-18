/** Shown the moment a deal is clicked, while the page reads the deal. */
export default function LoadingDeal() {
  const block = "animate-pulse rounded-lg border border-zinc-200 bg-white";
  return (
    <main className="flex flex-1 flex-col bg-zinc-50" aria-busy="true" aria-label="Opening the deal">
      <div className="h-14 border-b border-zinc-200 bg-white" />
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
        <div className="h-3 w-40 rounded bg-zinc-200" />
        <div className={`${block} h-28`} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-6">
            <div className={`${block} h-24`} />
            <div className={`${block} h-64`} />
          </div>
          <div className="space-y-6">
            <div className={`${block} h-40`} />
            <div className={`${block} h-32`} />
          </div>
        </div>
      </div>
    </main>
  );
}
