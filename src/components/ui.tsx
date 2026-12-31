// Shared building blocks for the Jurnataru look. Pages compose these instead of
// repeating Tailwind class lists, so the style stays consistent.
import { useState, useEffect, useRef } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { inputClass } from "./styles";

// ─── FORM CONTROLS ─────────────────────────────────────

export function Field({
  label,
  htmlFor,
  hint,
  className = "",
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-faint">{hint}</p>}
    </div>
  );
}

// Native select (keyboard and accessibility for free) with our own chevron
export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={`relative ${className}`}>
      <select
        {...props}
        className={`${inputClass} cursor-pointer appearance-none pr-9`}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-faint"
      />
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex h-10 items-center gap-2.5 rounded-lg text-sm text-ink-2"
    >
      <span
        className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          checked ? "bg-accent" : "bg-field"
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-4" : ""
          }`}
        />
      </span>
      {label}
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string; icon?: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex rounded-[10px] bg-subtle p-[3px]"
    >
      {options.map((o) => {
        const Icon = o.icon;
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex h-[34px] items-center gap-2 rounded-lg px-4 text-[13px] transition-colors ${
              active
                ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(28,27,25,0.1)]"
                : "font-medium text-muted hover:text-ink"
            }`}
          >
            {Icon && <Icon size={14} strokeWidth={1.75} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── LAYOUT ────────────────────────────────────────────

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-[26px] font-semibold leading-8 tracking-tight">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

const noticeTones = {
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-red-200 bg-red-50 text-red-800",
  info: "border-line bg-canvas text-ink-2",
};

export function Notice({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: keyof typeof noticeTones;
  icon?: LucideIcon;
  title: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${noticeTones[tone]}`}
    >
      {Icon && <Icon size={16} className="mt-0.5 shrink-0" />}
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">{title}</p>
        {children && <p className="text-xs opacity-80">{children}</p>}
      </div>
    </div>
  );
}

// Page numbers with ellipses: 1 … 4 5 6 … 12
export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
    .reduce<(number | "…")[]>((acc, p, i, arr) => {
      if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("…");
      acc.push(p);
      return acc;
    }, []);
  const arrow =
    "flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink disabled:pointer-events-none disabled:opacity-30";

  return (
    <nav aria-label="Pagination" className="flex items-center gap-1">
      <button
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
        className={arrow}
      >
        <ChevronLeft size={16} />
      </button>
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-xs text-faint">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p)}
            aria-current={p === page ? "page" : undefined}
            className={`h-8 min-w-8 rounded-lg px-2 text-xs font-medium tabular-nums transition-colors ${
              p === page ? "bg-ink text-white" : "text-ink-3 hover:bg-subtle"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        aria-label="Next page"
        className={arrow}
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

// "⋯" button opening a small menu of row actions
export function ActionMenu({
  label,
  items,
}: {
  label: string;
  items: {
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    disabled?: boolean;
    title?: string;
    danger?: boolean;
  }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-black/[0.04] hover:text-ink"
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 w-44 rounded-lg border border-line bg-surface p-1 shadow-[0_8px_24px_rgba(28,27,25,0.12)]"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                role="menuitem"
                disabled={item.disabled}
                title={item.title}
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={`flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm hover:bg-subtle disabled:pointer-events-none disabled:opacity-40 ${
                  item.danger ? "text-red-700" : "text-ink-2"
                }`}
              >
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
