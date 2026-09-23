import { ChartPie, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { ApiError } from "../api/client";
import {
  useBudgets,
  useCopyBudgets,
  useDeleteBudget,
  useMe,
} from "../api/hooks";
import type { Budget } from "../api/types";
import { BudgetForm } from "../components/forms/BudgetForm";
import { PeriodPicker } from "../components/domain/PeriodPicker";
import { StatTile } from "../components/domain/StatTile";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../components/ui/EmptyState";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { ProgressColored } from "../components/ui/Progress";
import { useTheme } from "../hooks/useTheme";
import { formatCurrency, formatPercent, monthLabel, toNumber } from "../lib/format";
import { iconFor } from "../lib/icons";
import { resolveCategoryColor } from "../lib/palette";
import { currentPeriod, shiftPeriod } from "../lib/utils";

export function BudgetsPage() {
  const toast = useToast();
  const { isDark } = useTheme();
  const { data: me } = useMe();

  const [period, setPeriod] = useState(currentPeriod);
  const { data, isLoading, isError, error, refetch } = useBudgets(period);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);

  const deleteMutation = useDeleteBudget({
    onSuccess: () => {
      toast.success("Presupuesto eliminado");
      setDeleting(null);
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo eliminar"),
  });

  const copyMutation = useCopyBudgets({
    onSuccess: (created) =>
      created.length
        ? toast.success(`Se copiaron ${created.length} presupuesto(s)`)
        : toast.info("El periodo destino ya tenía esos presupuestos"),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo copiar"),
  });

  const currency = me?.currency ?? "COP";
  const budgets = data ?? [];

  const totalBudget = budgets.reduce((sum, item) => sum + toNumber(item.amount), 0);
  const totalSpent = budgets.reduce((sum, item) => sum + toNumber(item.spent), 0);
  const overCount = budgets.filter((item) => toNumber(item.spent) > toNumber(item.amount))
    .length;
  const globalProgress = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  const previous = shiftPeriod(period, -1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PeriodPicker value={period} onChange={setPeriod} />

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            icon={<Copy className="h-3.5 w-3.5" />}
            loading={copyMutation.isPending}
            onClick={() =>
              copyMutation.mutate({
                from_year: previous.year,
                from_month: previous.month,
                to_year: period.year,
                to_month: period.month,
              })
            }
            title={`Copiar desde ${monthLabel(previous.month, previous.year)}`}
          >
            Copiar mes anterior
          </Button>

          <Button
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Nuevo presupuesto
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Presupuestado"
          value={formatCurrency(totalBudget, currency)}
          icon={ChartPie}
          footer={
            <span className="text-xs text-ink-muted">
              {budgets.length} categoría{budgets.length === 1 ? "" : "s"}
            </span>
          }
        />
        <StatTile
          label="Gastado"
          value={formatCurrency(totalSpent, currency)}
          footer={
            <span className="tabular text-xs text-ink-muted">
              {formatPercent(globalProgress, 0)} del presupuesto
            </span>
          }
        />
        <StatTile
          label="Disponible"
          value={
            <span
              className={
                totalBudget - totalSpent < 0 ? "text-[var(--expense)]" : undefined
              }
            >
              {formatCurrency(totalBudget - totalSpent, currency)}
            </span>
          }
          footer={
            overCount ? (
              <span className="text-xs font-medium text-[var(--status-critical)]">
                {overCount} categoría{overCount === 1 ? "" : "s"} excedida
                {overCount === 1 ? "" : "s"}
              </span>
            ) : (
              <span className="text-xs text-ink-muted">Todo en rango</span>
            )
          }
        />
      </div>

      <Card>
        <CardHeader
          title={`Presupuestos de ${monthLabel(period.month, period.year)}`}
          subtitle="El gasto se calcula con los movimientos del periodo"
        />

        {isError ? (
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : "No se pudieron cargar los presupuestos"
            }
            onRetry={refetch}
          />
        ) : isLoading ? (
          <LoadingBlock />
        ) : !budgets.length ? (
          <EmptyState
            icon={ChartPie}
            title="Sin presupuestos este mes"
            message="Define un límite por categoría de gasto, o copia los del mes anterior."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  Crear presupuesto
                </Button>
                <Button
                  variant="secondary"
                  loading={copyMutation.isPending}
                  onClick={() =>
                    copyMutation.mutate({
                      from_year: previous.year,
                      from_month: previous.month,
                      to_year: period.year,
                      to_month: period.month,
                    })
                  }
                >
                  Copiar mes anterior
                </Button>
              </div>
            }
          />
        ) : (
          <CardBody className="p-0">
            <ul className="divide-y divide-line">
              {budgets.map((budget, index) => {
                const Icon = iconFor(budget.category_icon);
                const color = resolveCategoryColor(budget.category_color, index, isDark);
                const spent = toNumber(budget.spent);
                const amount = toNumber(budget.amount);
                const remaining = toNumber(budget.remaining);
                const over = spent > amount;

                return (
                  <li key={budget.id} className="group px-5 py-4">
                    <div className="flex items-start gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: `${color}1a`, color }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-medium text-ink">
                            {budget.category_name}
                          </p>
                          <p className="tabular text-sm text-ink-secondary">
                            <span className="font-medium text-ink">
                              {formatCurrency(spent, currency)}
                            </span>
                            {" de "}
                            {formatCurrency(amount, currency)}
                          </p>
                        </div>

                        <div className="mt-2">
                          <ProgressColored
                            value={budget.progress}
                            color={over ? "var(--status-critical)" : color}
                          />
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="tabular text-ink-muted">
                            {formatPercent(budget.progress, 0)} usado
                          </span>
                          <span
                            className={
                              over
                                ? "tabular font-medium text-[var(--status-critical)]"
                                : "tabular text-ink-muted"
                            }
                          >
                            {over
                              ? `Excedido por ${formatCurrency(Math.abs(remaining), currency)}`
                              : `Quedan ${formatCurrency(remaining, currency)}`}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Editar presupuesto"
                          onClick={() => {
                            setEditing(budget);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Eliminar presupuesto"
                          onClick={() => setDeleting(budget)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--status-critical)]" />
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardBody>
        )}
      </Card>

      <BudgetForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        budget={editing}
        period={period}
        currency={currency}
        takenCategoryIds={budgets.map((item) => item.category_id)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar presupuesto"
        message={`Se eliminará el presupuesto de «${deleting?.category_name}» para ${monthLabel(
          deleting?.month ?? period.month,
          deleting?.year ?? period.year,
        )}. Los movimientos no se tocan.`}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}
