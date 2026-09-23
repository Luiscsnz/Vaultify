import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import type { CategoryBreakdownItem } from "../../api/types";
import { useTheme } from "../../hooks/useTheme";
import { formatCurrency, formatPercent, toNumber } from "../../lib/format";
import { CHART_INK, MAX_SERIES, OTHER_COLOR_DARK, OTHER_COLOR_LIGHT, resolveCategoryColor } from "../../lib/palette";
import { groupTail } from "../../lib/utils";

interface Slice {
  name: string;
  value: number;
  color: string;
  percentage: number;
  count: number;
}

/**
 * Reparto por categoría.
 *
 * Nunca se generan colores: pasadas ocho categorías, la cola se agrupa en
 * «Otros» con un gris que no compite con ninguna serie.
 */
export function CategoryDonut({
  data,
  currency = "COP",
  height = 240,
  emptyLabel = "Sin movimientos en el periodo",
}: {
  data: CategoryBreakdownItem[];
  currency?: string;
  height?: number;
  emptyLabel?: string;
}) {
  const { isDark } = useTheme();
  const ink = isDark ? CHART_INK.dark : CHART_INK.light;
  const otherColor = isDark ? OTHER_COLOR_DARK : OTHER_COLOR_LIGHT;

  const enriched: Slice[] = data.map((item, index) => ({
    name: item.category_name,
    value: toNumber(item.total),
    color: resolveCategoryColor(item.color, index, isDark),
    percentage: item.percentage,
    count: item.transaction_count,
  }));

  const slices = groupTail(enriched, MAX_SERIES, (tail) => ({
    name: `Otros (${tail.length})`,
    value: tail.reduce((sum, item) => sum + item.value, 0),
    color: otherColor,
    percentage: tail.reduce((sum, item) => sum + item.percentage, 0),
    count: tail.reduce((sum, item) => sum + item.count, 0),
  }));

  const total = slices.reduce((sum, item) => sum + item.value, 0);

  if (!slices.length || total === 0) {
    return (
      <div
        className="flex items-center justify-center text-sm text-ink-muted"
        style={{ height }}
      >
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative shrink-0" style={{ height, width: height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={2}
              strokeWidth={2}
              stroke={ink.surface}
            >
              {slices.map((slice) => (
                <Cell key={slice.name} fill={slice.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const slice = payload[0].payload as Slice;
                return (
                  <div className="rounded-lg border border-line bg-surface px-3 py-2 shadow-pop">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-ink">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-sm"
                        style={{ backgroundColor: slice.color }}
                      />
                      {slice.name}
                    </p>
                    <p className="mt-1 tabular text-xs text-ink-secondary">
                      {formatCurrency(slice.value, currency)} ·{" "}
                      {formatPercent(slice.percentage)}
                    </p>
                    <p className="tabular text-xs text-ink-muted">
                      {slice.count} movimiento{slice.count === 1 ? "" : "s"}
                    </p>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* El total va en el centro: es la cifra que se busca primero. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-medium uppercase tracking-wide text-ink-muted">
            Total
          </span>
          <span className="tabular text-sm font-semibold text-ink">
            {formatCurrency(total, currency, { compact: true })}
          </span>
        </div>
      </div>

      {/* Tabla-leyenda: da la lectura exacta que el donut no puede dar. */}
      <ul className="min-w-0 flex-1 space-y-1.5">
        {slices.map((slice) => (
          <li key={slice.name} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: slice.color }}
            />
            <span className="min-w-0 flex-1 truncate text-ink-secondary">{slice.name}</span>
            <span className="tabular shrink-0 text-xs text-ink-muted">
              {formatPercent(slice.percentage, 0)}
            </span>
            <span className="tabular shrink-0 font-medium text-ink">
              {formatCurrency(slice.value, currency, { compact: true })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
