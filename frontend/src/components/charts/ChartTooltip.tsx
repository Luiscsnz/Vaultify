import { formatCurrency } from "../../lib/format";

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
}

/**
 * Tooltip común. Un gráfico HTML es interactivo por defecto: toda serie
 * lleva su valor al pasar el cursor, con el nombre al lado del color.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  currency = "COP",
  extra,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  currency?: string;
  /** Línea extra al pie (por ejemplo, el neto). */
  extra?: (entries: TooltipEntry[]) => string | null;
}) {
  if (!active || !payload?.length) return null;

  const footer = extra?.(payload) ?? null;

  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 shadow-pop">
      {label !== undefined ? (
        <p className="mb-1.5 text-xs font-medium text-ink">{label}</p>
      ) : null}

      <ul className="space-y-1">
        {payload.map((entry, index) => (
          <li
            key={`${entry.name}-${index}`}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-ink-secondary">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-sm"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="tabular font-medium text-ink">
              {formatCurrency(entry.value ?? 0, currency)}
            </span>
          </li>
        ))}
      </ul>

      {footer ? (
        <p className="mt-1.5 border-t border-line pt-1.5 text-xs text-ink-secondary">
          {footer}
        </p>
      ) : null}
    </div>
  );
}

/** Leyenda propia: identidad nunca depende sólo del color del trazo. */
export function ChartLegend({
  items,
}: {
  items: { label: string; color: string }[];
}) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-sm"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
