import {
  CalendarClock,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { ApiError } from "../api/client";
import {
  useDeleteRecurring,
  useMe,
  useRecurring,
  useRunRecurring,
  useUpdateRecurring,
} from "../api/hooks";
import type { RecurringTransaction } from "../api/types";
import { Amount } from "../components/domain/Money";
import { StatTile } from "../components/domain/StatTile";
import { RecurringForm } from "../components/forms/RecurringForm";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../components/ui/EmptyState";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { formatCurrency, formatDate, relativeDate, toNumber } from "../lib/format";
import { frequencyLabel, iconFor } from "../lib/icons";

export function RecurringPage() {
  const toast = useToast();
  const { data: me } = useMe();

  const { data, isLoading, isError, error, refetch } = useRecurring();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringTransaction | null>(null);
  const [deleting, setDeleting] = useState<RecurringTransaction | null>(null);

  const updateMutation = useUpdateRecurring({
    onSuccess: (item) =>
      toast.success(item.is_active ? "Programación reactivada" : "Programación pausada"),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo actualizar"),
  });

  const deleteMutation = useDeleteRecurring({
    onSuccess: () => {
      toast.success("Programación eliminada");
      setDeleting(null);
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo eliminar"),
  });

  const runMutation = useRunRecurring({
    onSuccess: (result) =>
      result.generated > 0 ? toast.success(result.message) : toast.info(result.message),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudieron generar"),
  });

  const currency = me?.currency ?? "COP";
  const items = data ?? [];
  const due = items.filter((item) => item.is_due);

  const monthlyExpense = items
    .filter((item) => item.is_active && item.type === "expense")
    .reduce((sum, item) => sum + monthlyEquivalent(item), 0);
  const monthlyIncome = items
    .filter((item) => item.is_active && item.type === "income")
    .reduce((sum, item) => sum + monthlyEquivalent(item), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Gastos fijos al mes"
          value={formatCurrency(monthlyExpense, currency)}
          icon={Repeat}
          footer={
            <span className="text-xs text-ink-muted">Equivalente mensual estimado</span>
          }
        />
        <StatTile
          label="Ingresos fijos al mes"
          value={formatCurrency(monthlyIncome, currency)}
          footer={
            <span className="text-xs text-ink-muted">Equivalente mensual estimado</span>
          }
        />
        <StatTile
          label="Pendientes de generar"
          value={due.length}
          icon={CalendarClock}
          footer={
            due.length ? (
              <span className="text-xs font-medium text-ink">
                Ejecuta para registrarlos
              </span>
            ) : (
              <span className="text-xs text-ink-muted">Todo al día</span>
            )
          }
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {due.length ? (
          <Button
            variant="secondary"
            icon={<Play className="h-3.5 w-3.5" />}
            loading={runMutation.isPending}
            onClick={() => runMutation.mutate()}
          >
            Generar {due.length} pendiente{due.length === 1 ? "" : "s"}
          </Button>
        ) : null}

        <Button
          icon={<Plus className="h-3.5 w-3.5" />}
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Programar movimiento
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Movimientos programados"
          subtitle="Los movimientos se crean cuando ejecutas los pendientes, no automáticamente"
        />

        {isError ? (
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : "No se pudieron cargar las programaciones"
            }
            onRetry={refetch}
          />
        ) : isLoading ? (
          <LoadingBlock />
        ) : !items.length ? (
          <EmptyState
            icon={Repeat}
            title="Sin movimientos fijos"
            message="Programa el arriendo, las suscripciones o la nómina para no registrarlos cada mes."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Programar el primero
              </Button>
            }
          />
        ) : (
          <CardBody className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Concepto
                    </th>
                    <th className="px-3 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Frecuencia
                    </th>
                    <th className="px-3 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Próxima
                    </th>
                    <th className="px-3 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Estado
                    </th>
                    <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Monto
                    </th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => {
                    const Icon = iconFor(item.category_icon);
                    const color = item.category_color ?? "#898781";

                    return (
                      <tr key={item.id} className="group transition-colors hover:bg-surface-2">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                              style={{ backgroundColor: `${color}1a`, color }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-ink">
                                {item.name}
                              </span>
                              <span className="block truncate text-xs text-ink-muted">
                                {item.category_name ?? "Sin categoría"} · {item.account_name}
                              </span>
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-ink-secondary">
                          {frequencyLabel(item.frequency, item.interval)}
                        </td>

                        <td className="px-3 py-3">
                          <span className="tabular block whitespace-nowrap text-ink-secondary">
                            {formatDate(item.next_run_date)}
                          </span>
                          <span className="block text-xs text-ink-muted">
                            {relativeDate(item.next_run_date)}
                          </span>
                        </td>

                        <td className="px-3 py-3">
                          {!item.is_active ? (
                            <Badge tone="muted">Pausada</Badge>
                          ) : item.is_due ? (
                            <Badge tone="warning">Pendiente</Badge>
                          ) : (
                            <Badge tone="good">Activa</Badge>
                          )}
                        </td>

                        <td className="px-3 py-3 text-right">
                          <Amount value={item.amount} type={item.type} currency={currency} />
                        </td>

                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            {item.is_due && item.is_active ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Generar ahora"
                                title="Generar ahora"
                                loading={
                                  runMutation.isPending &&
                                  runMutation.variables?.recurring_id === item.id
                                }
                                onClick={() => runMutation.mutate({ recurring_id: item.id })}
                              >
                                <Play className="h-3.5 w-3.5" />
                              </Button>
                            ) : null}

                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={item.is_active ? "Pausar" : "Reactivar"}
                              title={item.is_active ? "Pausar" : "Reactivar"}
                              onClick={() =>
                                updateMutation.mutate({
                                  id: item.id,
                                  body: { is_active: !item.is_active },
                                })
                              }
                            >
                              {item.is_active ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                            </Button>

                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Editar programación"
                              onClick={() => {
                                setEditing(item);
                                setFormOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Eliminar programación"
                              onClick={() => setDeleting(item)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--status-critical)]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardBody>
        )}
      </Card>

      <RecurringForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        recurring={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar programación"
        message={`Se eliminará «${deleting?.name}». Los movimientos que ya generó se conservan.`}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}

/** Lleva cualquier frecuencia a su equivalente mensual aproximado. */
function monthlyEquivalent(item: RecurringTransaction): number {
  const amount = toNumber(item.amount);
  const interval = Math.max(1, item.interval);

  switch (item.frequency) {
    case "daily":
      return (amount * 30) / interval;
    case "weekly":
      return (amount * 52) / 12 / interval;
    case "monthly":
      return amount / interval;
    case "yearly":
      return amount / 12 / interval;
    default:
      return amount;
  }
}
