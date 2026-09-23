import { Download, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";

import { useByCategory, useCashflow, useMe, useSummary } from "../api/hooks";
import { CashflowChart } from "../components/charts/CashflowChart";
import { CategoryDonut } from "../components/charts/CategoryDonut";
import { Delta, NetAmount } from "../components/domain/Money";
import { PeriodPicker } from "../components/domain/PeriodPicker";
import { StatTile } from "../components/domain/StatTile";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { ErrorState } from "../components/ui/EmptyState";
import { Select } from "../components/ui/Field";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { formatCurrency, formatPercent, monthLabel, toNumber } from "../lib/format";
import { currentPeriod } from "../lib/utils";

const RANGE_OPTIONS = [
  { value: 3, label: "3 meses" },
  { value: 6, label: "6 meses" },
  { value: 12, label: "12 meses" },
  { value: 24, label: "24 meses" },
];

export function ReportsPage() {
  const toast = useToast();
  const { data: me } = useMe();
  const [period, setPeriod] = useState(currentPeriod);
  const [months, setMonths] = useState(12);

  const summaryQuery = useSummary(period);
  const cashflowQuery = useCashflow({ ...period, months });
  const expenseQuery = useByCategory({ ...period, type: "expense" });
  const incomeQuery = useByCategory({ ...period, type: "income" });

  const currency = summaryQuery.data?.currency ?? me?.currency ?? "COP";
  const cashflow = cashflowQuery.data ?? [];

  /** Exporta el flujo de caja del rango visible como CSV. */
  function exportCsv() {
    if (!cashflow.length) {
      toast.error("No hay datos para exportar");
      return;
    }

    const header = ["periodo", "etiqueta", "ingresos", "gastos", "neto"];
    const rows = cashflow.map((point) => [
      point.period,
      point.label,
      point.income,
      point.expense,
      point.net,
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vaultify-flujo-${months}m.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast.success("CSV descargado");
  }

  const totals = cashflow.reduce(
    (acc, point) => ({
      income: acc.income + toNumber(point.income),
      expense: acc.expense + toNumber(point.expense),
    }),
    { income: 0, expense: 0 },
  );

  const avgIncome = cashflow.length ? totals.income / cashflow.length : 0;
  const avgExpense = cashflow.length ? totals.expense / cashflow.length : 0;

  const best = cashflow.reduce<(typeof cashflow)[number] | null>(
    (acc, point) => (!acc || toNumber(point.net) > toNumber(acc.net) ? point : acc),
    null,
  );
  const worst = cashflow.reduce<(typeof cashflow)[number] | null>(
    (acc, point) => (!acc || toNumber(point.net) < toNumber(acc.net) ? point : acc),
    null,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PeriodPicker value={period} onChange={setPeriod} />

        <div className="flex items-center gap-2">
          <Select
            value={months}
            onChange={(event) => setMonths(Number(event.target.value))}
            className="w-auto"
            aria-label="Rango del flujo de caja"
          >
            {RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                Últimos {option.label}
              </option>
            ))}
          </Select>

          <Button
            variant="secondary"
            icon={<Download className="h-3.5 w-3.5" />}
            onClick={exportCsv}
          >
            Exportar CSV
          </Button>
        </div>
      </div>

      {summaryQuery.isError ? (
        <Card>
          <ErrorState
            message="No se pudo cargar el resumen del periodo"
            onRetry={summaryQuery.refetch}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label={`Ingresos · ${monthLabel(period.month, period.year)}`}
            value={formatCurrency(summaryQuery.data?.income ?? 0, currency)}
            footer={<Delta value={summaryQuery.data?.income_change ?? null} />}
          />
          <StatTile
            label={`Gastos · ${monthLabel(period.month, period.year)}`}
            value={formatCurrency(summaryQuery.data?.expense ?? 0, currency)}
            footer={<Delta value={summaryQuery.data?.expense_change ?? null} invert />}
          />
          <StatTile
            label="Balance del periodo"
            value={<NetAmount value={summaryQuery.data?.net ?? 0} currency={currency} />}
            footer={
              <span className="tabular text-xs text-ink-muted">
                Tasa de ahorro {formatPercent(summaryQuery.data?.savings_rate ?? 0, 0)}
              </span>
            }
          />
          <StatTile
            label={`Promedio mensual · ${months} m`}
            value={formatCurrency(avgExpense, currency)}
            footer={
              <span className="tabular text-xs text-ink-muted">
                de gasto · {formatCurrency(avgIncome, currency, { compact: true })} de ingreso
              </span>
            }
          />
        </div>
      )}

      <Card>
        <CardHeader
          title="Evolución del flujo de caja"
          subtitle={`Ingresos y gastos de los últimos ${months} meses`}
        />
        <CardBody>
          {cashflowQuery.isLoading ? (
            <LoadingBlock />
          ) : cashflowQuery.isError ? (
            <ErrorState
              message="No se pudo cargar el flujo de caja"
              onRetry={cashflowQuery.refetch}
            />
          ) : (
            <>
              <CashflowChart data={cashflow} currency={currency} height={300} />

              {best && worst ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
                    <TrendingUp
                      className="h-4 w-4 shrink-0 text-[var(--status-good)]"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 text-xs">
                      <span className="block text-ink-secondary">Mejor mes</span>
                      <span className="tabular block font-medium text-ink">
                        {best.label} · {formatCurrency(best.net, currency)}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
                    <TrendingDown
                      className="h-4 w-4 shrink-0 text-[var(--status-critical)]"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 text-xs">
                      <span className="block text-ink-secondary">Mes más ajustado</span>
                      <span className="tabular block font-medium text-ink">
                        {worst.label} · {formatCurrency(worst.net, currency)}
                      </span>
                    </span>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Gastos por categoría"
            subtitle={monthLabel(period.month, period.year)}
          />
          <CardBody>
            {expenseQuery.isLoading ? (
              <LoadingBlock />
            ) : (
              <CategoryDonut data={expenseQuery.data ?? []} currency={currency} />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Ingresos por categoría"
            subtitle={monthLabel(period.month, period.year)}
          />
          <CardBody>
            {incomeQuery.isLoading ? (
              <LoadingBlock />
            ) : (
              <CategoryDonut
                data={incomeQuery.data ?? []}
                currency={currency}
                emptyLabel="Sin ingresos en el periodo"
              />
            )}
          </CardBody>
        </Card>
      </div>

      {/* Vista de tabla: da la lectura exacta que los gráficos no pueden dar. */}
      <Card>
        <CardHeader
          title="Detalle mensual"
          subtitle="Los mismos datos del gráfico, en cifras"
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                    Mes
                  </th>
                  <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wide text-ink-secondary">
                    Ingresos
                  </th>
                  <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wide text-ink-secondary">
                    Gastos
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-medium uppercase tracking-wide text-ink-secondary">
                    Neto
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {cashflow.map((point) => (
                  <tr key={point.period} className="transition-colors hover:bg-surface-2">
                    <td className="px-5 py-2.5 text-ink">{point.label}</td>
                    <td className="tabular px-3 py-2.5 text-right text-ink-secondary">
                      {formatCurrency(point.income, currency)}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-ink-secondary">
                      {formatCurrency(point.expense, currency)}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <NetAmount value={point.net} currency={currency} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-surface-2">
                  <td className="px-5 py-3 text-sm font-semibold text-ink">Total</td>
                  <td className="tabular px-3 py-3 text-right text-sm font-medium text-ink">
                    {formatCurrency(totals.income, currency)}
                  </td>
                  <td className="tabular px-3 py-3 text-right text-sm font-medium text-ink">
                    {formatCurrency(totals.expense, currency)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <NetAmount
                      value={totals.income - totals.expense}
                      currency={currency}
                      className="text-sm font-semibold"
                    />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
