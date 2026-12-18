"use client";

import { useEffect, useState } from "react";

/**
 * On wide screens the action bar sits beside the board. On laptop-sized screens
 * it slides out from the right, so the board's five open stages fit across the
 * screen without scrolling sideways.
 */
export function ActionDrawer({ children, count }: { children: React.ReactNode; count: number }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-30 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-zinc-700 2xl:hidden"
        aria-expanded={open}
        aria-controls="action-drawer"
      >
        Actions{count > 0 && <span className="ml-1.5 rounded-full bg-red-500 px-1.5 text-xs tabular-nums">{count}</span>}
      </button>

      {open && <div className="fixed inset-0 z-40 bg-black/20 2xl:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <aside
        id="action-drawer"
        className={`fixed inset-y-0 right-0 z-50 w-[min(24rem,100vw)] overflow-y-auto bg-zinc-50 p-4 shadow-xl transition-transform ${
          open ? "translate-x-0" : "translate-x-full"
        } 2xl:sticky 2xl:inset-auto 2xl:top-4 2xl:z-auto 2xl:max-h-[calc(100vh-2rem)] 2xl:w-auto 2xl:translate-x-0 2xl:self-start 2xl:bg-transparent 2xl:p-0 2xl:shadow-none`}
      >
        <div className="mb-3 flex justify-end 2xl:hidden">
          <button type="button" onClick={() => setOpen(false)} className="text-sm text-zinc-500 hover:text-zinc-900">
            Close ✕
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}
