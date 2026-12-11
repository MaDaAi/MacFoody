import { cn } from "@/lib/cn";

/** MacFoody mark: a bowl with a rising leaf, drawn as an original glyph. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("h-8 w-8", className)}>
      <rect width="40" height="40" rx="12" fill="var(--primary)" />
      <path d="M8 20h24a12 12 0 0 1-24 0Z" fill="var(--on-primary)" />
      <path d="M20 17c0-5 3-8 8-9-0.5 5-3.5 8.5-8 9Z" fill="var(--accent)" />
      <path d="M19 17c-1-3-3.5-5-6.5-5.5 0.4 3.2 2.6 5.3 6.5 5.5Z" fill="var(--accent)" opacity="0.75" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {!compact && (
        <span className="font-display text-xl font-extrabold tracking-tight text-text">
          Mac<span className="text-primary">Foody</span>
        </span>
      )}
    </span>
  );
}
