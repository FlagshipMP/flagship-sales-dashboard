// The ⓘ next to a card's title. Hover it, or tap it (it takes focus), to read
// how the number is worked out. Screen readers get the text as the label.
// Pure CSS, so it needs no script.
export function InfoTip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={`How this is worked out: ${text}`}
        className="flex h-5 w-5 items-center justify-center rounded-full text-zinc-400 hover:text-zinc-700 focus:text-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M12 11v6M12 7.5v.01" />
        </svg>
      </button>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute top-full right-0 z-30 mt-1.5 w-72 max-w-[80vw] rounded-lg bg-zinc-900 p-3 text-xs leading-snug font-normal text-white opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}
