import { AlertTriangle, CheckCircle2 } from "lucide-react";

import type { BudgetStatusItem } from "../../api/types";
import { useTheme } from "../../hooks/useTheme";
import { formatCurrency, formatPercent, toNumber } from "../../lib/format";
import { resolveCategoryColor } from "../../lib/palette";
import { ProgressColored } from "../ui/Progress";

/**
 * Ejecución de los presupuestos del mes.
 *
 * Barras horizontales con etiqueta directa: cada fila dice su nombre y su
 * cifra, así que el color queda como refuerzo y no como único canal.
 */
export function BudgetBars({
  data,
  currency = "COP",
  limit,
}: {
  data: BudgetStatusItem[];
  currency?: string;
  limit?: number;
}) {
  const { isDark } = useTheme();
  const rows = limit ? data.slice(0, limit) : data;

  return (
    <ul className="space-y-4">
      {rows.map((item, index) => {
        const color = resolveCategoryColor(item.color, index, isDark);
        const over = item.is_over;
        const near = !over && item.progress >= 80;

        return (
          <li key={item.budget_id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: color }}
                />
                <span className="truncate text-sm font-medium text-ink">
                  {item.category_name}
                </span>
                {over ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--status-critical)]">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    excedido
                  </span>
                ) : near ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-ink-secondary">
                    <AlertTriangle
                      className="h-3 w-3 text-[var(--status-warning)]"
                      aria-hidden="true"
                    />
                    al límite
                  </span>
                ) : item.progress === 0 ? null : (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-muted">
                    <CheckCircle2
                      className="h-3 w-3 text-[var(--status-good)]"
                      aria-hidden="true"
                    />
                    en rango
                  </span>
                )}
              </span>

              <span className="tabular shrink-0 text-xs text-ink-secondary">
                <span className="font-medium text-ink">
                  {formatCurrency(item.spent, currency, { compact: true })}
                </span>
                {" / "}
                {formatCurrency(item.amount, currency, { compact: true })}
              </span>
            </div>

            <ProgressColored
              value={item.progress}
              color={over ? "var(--status-critical)" : color}
            />

            <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
              <span className="tabular">{formatPercent(item.progress, 0)} usado</span>
              <span className="tabular">
                {toNumber(item.remaining) >= 0
                  ? `Quedan ${formatCurrency(item.remaining, currency, { compact: true })}`
                  : `Sobregiro ${formatCurrency(Math.abs(toNumber(item.remaining)), currency, { compact: true })}`}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
