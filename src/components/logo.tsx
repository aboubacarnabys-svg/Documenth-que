import { cn } from "@/lib/utils";

export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden="true">
        <rect
          width="64"
          height="64"
          rx="14"
          className={inverted ? "fill-primary-foreground" : "fill-primary"}
        />
        <path
          d="M32 20c-5-4-12-5-18-4v28c6-1 13 0 18 4 5-4 12-5 18-4V16c-6-1-13 0-18 4Z"
          className={inverted ? "fill-primary" : "fill-primary-foreground"}
        />
        <path
          d="M32 20v28"
          strokeWidth="3"
          className={inverted ? "stroke-primary-foreground" : "stroke-primary"}
        />
        <path d="M36 14h10v16l-5-4-5 4Z" className="fill-brand" />
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight">Documenthèque</span>
    </span>
  );
}