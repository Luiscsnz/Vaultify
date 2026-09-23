import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../../lib/utils";

/**
 * Cifra destacada. Un número solo no necesita gráfico: la etiqueta lo
 * nombra y el pie lleva el contexto (variación, meta, conteo).
 */
export function StatTile({
  label,
  value,
  footer,
  icon: Icon,
  accent,
  className,
}: {
  label: string;
  value: ReactNode;
  footer?: ReactNode;
  icon?: LucideIcon;
  /** Color del icono; identifica la métrica, no su magnitud. */
  accent?: string;
  className?: string;
}) {
  return (
    <div className={cn("card p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-secondary">
          {label}
        </p>
        {Icon ? (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: accent ? `${accent}1a` : "var(--surface-2)",
              color: accent ?? "var(--ink-muted)",
            }}
          >
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>

      <p className="mt-3 text-2xl font-semibold leading-none text-ink">{value}</p>

      {footer ? <div className="mt-2.5 flex flex-wrap items-center gap-1.5">{footer}</div> : null}
    </div>
  );
}
