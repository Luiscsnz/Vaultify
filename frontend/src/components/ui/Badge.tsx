import type { ReactNode } from "react";

import { cn } from "../../lib/utils";

type Tone = "neutral" | "accent" | "good" | "warning" | "critical" | "muted";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-2 text-ink-secondary border-line",
  accent: "bg-[var(--accent-soft)] text-[var(--accent)] border-transparent",
  good: "bg-[var(--good-soft)] text-[var(--status-good)] border-transparent",
  // El amarillo de aviso no alcanza contraste de texto: la etiqueta va en
  // tinta normal y el color queda en el fondo.
  warning: "bg-[var(--warning-soft)] text-ink border-transparent",
  critical: "bg-[var(--critical-soft)] text-[var(--status-critical)] border-transparent",
  muted: "bg-transparent text-ink-muted border-line",
};

export function Badge({
  tone = "neutral",
  icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** Punto de color de una entidad. Acompaña siempre a su nombre. */
export function ColorDot({
  color,
  className,
}: {
  color: string | null | undefined;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", className)}
      style={{ backgroundColor: color ?? "var(--ink-muted)" }}
    />
  );
}
