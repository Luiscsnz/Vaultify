import { ArrowDownRight, ArrowLeftRight, ArrowUpRight } from "lucide-react";

import { formatCurrency, toNumber } from "../../lib/format";
import { cn } from "../../lib/utils";

/**
 * Monto con signo.
 *
 * El signo y el icono son el canal principal: el verde/rojo sólo refuerza,
 * porque ese par no alcanza la separación necesaria para daltonismo.
 */
export function Amount({
  value,
  type,
  currency = "COP",
  className,
  showIcon = false,
  compact = false,
}: {
  value: string | number;
  type?: string;
  currency?: string;
  className?: string;
  showIcon?: boolean;
  compact?: boolean;
}) {
  const amount = toNumber(value);
  const kind = type ?? (amount >= 0 ? "income" : "expense");

  const tone =
    kind === "income"
      ? "text-[var(--income)]"
      : kind === "expense"
        ? "text-[var(--expense)]"
        : "text-ink-secondary";

  const sign = kind === "income" ? "+" : kind === "expense" ? "−" : "";

  const Icon =
    kind === "income" ? ArrowUpRight : kind === "expense" ? ArrowDownRight : ArrowLeftRight;

  return (
    <span className={cn("inline-flex items-center gap-1 tabular font-medium", tone, className)}>
      {showIcon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
      <span>
        {sign}
        {formatCurrency(Math.abs(amount), currency, { compact })}
      </span>
    </span>
  );
}

/** Saldo neto: el signo lo determina el valor, no el tipo. */
export function NetAmount({
  value,
  currency = "COP",
  className,
  compact = false,
}: {
  value: string | number;
  currency?: string;
  className?: string;
  compact?: boolean;
}) {
  const amount = toNumber(value);
  return (
    <span
      className={cn(
        "tabular font-medium",
        amount > 0
          ? "text-[var(--income)]"
          : amount < 0
            ? "text-[var(--expense)]"
            : "text-ink",
        className,
      )}
    >
      {formatCurrency(amount, currency, { signed: true, compact })}
    </span>
  );
}

/** Variación porcentual frente al periodo anterior. */
export function Delta({
  value,
  invert = false,
  className,
}: {
  value: number | null | undefined;
  /** En gastos, subir es malo: invierte la lectura del color. */
  invert?: boolean;
  className?: string;
}) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className={cn("text-xs text-ink-muted", className)}>sin base previa</span>;
  }

  const rising = value > 0;
  const good = invert ? !rising : rising;
  const Icon = rising ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular",
        value === 0
          ? "text-ink-muted"
          : good
            ? "text-[var(--income)]"
            : "text-[var(--expense)]",
        className,
      )}
    >
      {value !== 0 ? <Icon className="h-3 w-3" aria-hidden="true" /> : null}
      {Math.abs(value).toFixed(1)} %
      <span className="font-normal text-ink-muted">vs mes anterior</span>
    </span>
  );
}
