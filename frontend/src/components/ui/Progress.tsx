import { cn } from "../../lib/utils";

/**
 * Barra de progreso. El color de estado nunca viaja solo: quien la usa
 * muestra además el porcentaje o una etiqueta de estado.
 */
export function Progress({
  value,
  tone = "accent",
  className,
  trackClassName,
  label,
}: {
  value: number;
  tone?: "accent" | "good" | "warning" | "critical" | "custom";
  className?: string;
  trackClassName?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

  const colors: Record<string, string> = {
    accent: "var(--accent)",
    good: "var(--status-good)",
    warning: "var(--status-warning)",
    critical: "var(--status-critical)",
    custom: "var(--accent)",
  };

  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-2", trackClassName)}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", className)}
        style={{ width: `${clamped}%`, backgroundColor: colors[tone] }}
      />
    </div>
  );
}

/** Barra con color propio de la entidad (categoría, meta, cuenta). */
export function ProgressColored({
  value,
  color,
  className,
}: {
  value: number;
  color: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-2", className)}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}
