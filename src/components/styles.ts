// Shared Tailwind class lists for the Jurnataru look (see also ui.tsx)

// ─── BUTTONS ───────────────────────────────────────────

const btnBase =
  "flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40";

export const btn = {
  // Main call to action of a page (e.g. Export PDF)
  primary: `${btnBase} bg-accent text-white hover:bg-accent-hover`,
  // Page-level create actions (New project, Add session)
  dark: `${btnBase} bg-ink text-white hover:bg-ink-2`,
  secondary: `${btnBase} border border-field bg-surface text-ink hover:bg-subtle`,
  danger: `${btnBase} bg-red-600 text-white hover:bg-red-700`,
  ghost: `${btnBase} text-ink-3 hover:bg-black/[0.04] hover:text-ink`,
};

// ─── FORM CONTROLS ─────────────────────────────────────

export const inputClass =
  "h-10 w-full rounded-lg border border-field bg-surface px-3 text-sm text-ink placeholder:text-faint transition-colors hover:border-ink/25 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15";

export const textareaClass =
  "w-full rounded-lg border border-field bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors hover:border-ink/25 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15";

// ─── LAYOUT ────────────────────────────────────────────

export const pageClass = "flex flex-col gap-6 px-6 pb-10 pt-8 lg:px-10";
