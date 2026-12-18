"use client";

/**
 * Day / night switch. Flips the "dark" class on the page and remembers the
 * choice for a year in a cookie, so every page opens the same way next time.
 * Both labels are drawn; CSS shows the right one, so there's nothing to load.
 */
export function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle("dark");
    document.cookie = `theme=${dark ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-indigo-100/70 hover:bg-[#ffffff0f] hover:text-[#fff]"
    >
      <span aria-hidden className="w-5 text-center dark:hidden">
        <MoonIcon />
      </span>
      <span aria-hidden className="hidden w-5 text-center dark:inline">
        <SunIcon />
      </span>
      <span className="hidden lg:inline">
        <span className="dark:hidden">Night mode</span>
        <span className="hidden dark:inline">Day mode</span>
      </span>
      <span className="sr-only">Switch between day and night mode</span>
    </button>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
