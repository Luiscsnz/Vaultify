import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  CheckCircle2,
  Minus,
  Pencil,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { ApiError } from "../api/client";
import {
  useContributeGoal,
  useDeleteGoal,
  useGoals,
  useMe,
  useUpdateGoal,
} from "../api/hooks";
import type { Goal } from "../api/types";
import { GoalForm } from "../components/forms/GoalForm";
import { StatTile } from "../components/domain/StatTile";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardBody } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../components/ui/EmptyState";
import { AmountInput, Field } from "../components/ui/Field";
import { Modal } from "../components/ui/Modal";
import { ProgressColored } from "../components/ui/Progress";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { formatCurrency, formatDate, formatPercent, toNumber } from "../lib/format";
import { iconFor } from "../lib/icons";
import { CATEGORICAL_LIGHT } from "../lib/palette";

export function GoalsPage() {
  const toast = useToast();
  const { data: me } = useMe();
  const [showArchived, setShowArchived] = useState(false);

  const { data, isLoading, isError, error, refetch } = useGoals(showArchived);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [contributing, setContributing] = useState<Goal | null>(null);
  const [contribution, setContribution] = useState("");
  const [isWithdrawal, setIsWithdrawal] = useState(false);

  const updateMutation = useUpdateGoal({
    onSuccess: (goal) =>
      toast.success(goal.is_archived ? "Meta archivada" : "Meta reactivada"),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo actualizar"),
  });

  const deleteMutation = useDeleteGoal({
    onSuccess: () => {
      toast.success("Meta eliminada");
      setDeleting(null);
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo eliminar"),
  });

  const contributeMutation = useContributeGoal({
    onSuccess: (goal) => {
      toast.success(
        goal.is_completed ? "¡Meta completada!" : "Aporte registrado",
      );
      setContributing(null);
      setContribution("");
      setIsWithdrawal(false);
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo registrar el aporte"),
  });

  const currency = me?.currency ?? "COP";
  const goals = data ?? [];
  const active = goals.filter((goal) => !goal.is_archived);

  const totalTarget = active.reduce((sum, goal) => sum + toNumber(goal.target_amount), 0);
  const totalSaved = active.reduce((sum, goal) => sum + toNumber(goal.current_amount), 0);
  const completed = active.filter((goal) => goal.is_completed).length;

  function submitContribution() {
    if (!contributing) return;
    const value = Number(contribution);
    if (!value || value <= 0) {
      toast.error("Ingresa un monto mayor a cero");
      return;
    }
    contributeMutation.mutate({
      id: contributing.id,
      amount: String(isWithdrawal ? -value : value),
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Ahorrado"
          value={formatCurrency(totalSaved, currency)}
          icon={Target}
          footer={
            <span className="tabular text-xs text-ink-muted">
              {totalTarget > 0
                ? `${formatPercent((totalSaved / totalTarget) * 100, 0)} del objetivo total`
                : "Sin metas activas"}
            </span>
          }
        />
        <StatTile
          label="Objetivo total"
          value={formatCurrency(totalTarget, currency)}
          footer={
            <span className="text-xs text-ink-muted">
              {active.length} meta{active.length === 1 ? "" : "s"} activa
              {active.length === 1 ? "" : "s"}
            </span>
          }
        />
        <StatTile
          label="Falta"
          value={formatCurrency(Math.max(0, totalTarget - totalSaved), currency)}
          footer={
            completed ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--status-good)]">
                <CheckCircle2 className="h-3 w-3" />
                {completed} completada{completed === 1 ? "" : "s"}
              </span>
            ) : (
              <span className="text-xs text-ink-muted">Sigue aportando</span>
            )
          }
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-secondary">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
            className="h-4 w-4 rounded border-line accent-[var(--accent)]"
          />
          Mostrar archivadas
        </label>

        <Button
          icon={<Plus className="h-3.5 w-3.5" />}
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Nueva meta
        </Button>
      </div>

      {isError ? (
        <Card>
          <ErrorState
            message={error instanceof Error ? error.message : "No se pudieron cargar las metas"}
            onRetry={refetch}
          />
        </Card>
      ) : isLoading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !goals.length ? (
        <Card>
          <EmptyState
            icon={Target}
            title="Sin metas de ahorro"
            message="Define hacia qué estás ahorrando: un viaje, un fondo de emergencia, una compra."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Crear la primera meta
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const Icon = iconFor(goal.icon);
            const color = goal.color ?? CATEGORICAL_LIGHT[6];
            const late =
              goal.days_left !== null && goal.days_left < 0 && !goal.is_completed;

            return (
              <Card key={goal.id} className="flex flex-col">
                <CardBody className="flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: `${color}1a`, color }}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {goal.name}
                        </p>
                        <p className="tabular text-xs text-ink-secondary">
                          {formatCurrency(goal.current_amount, currency)} de{" "}
                          {formatCurrency(goal.target_amount, currency)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {goal.is_archived ? <Badge tone="muted">Archivada</Badge> : null}
                      {goal.is_completed ? (
                        <Badge tone="good" icon={<CheckCircle2 className="h-3 w-3" />}>
                          Completada
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4">
                    <ProgressColored value={goal.progress} color={color} />
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className="tabular font-medium text-ink">
                        {formatPercent(goal.progress, 0)}
                      </span>
                      <span className="tabular text-ink-muted">
                        Faltan {formatCurrency(goal.remaining, currency, { compact: true })}
                      </span>
                    </div>
                  </div>

                  {goal.target_date ? (
                    <p
                      className={`mt-3 inline-flex items-center gap-1.5 text-xs ${
                        late ? "text-[var(--status-critical)]" : "text-ink-secondary"
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDate(goal.target_date)}
                      {goal.days_left !== null ? (
                        <span className="tabular">
                          ·{" "}
                          {goal.days_left >= 0
                            ? `${goal.days_left} día${goal.days_left === 1 ? "" : "s"}`
                            : `${Math.abs(goal.days_left)} día${
                                Math.abs(goal.days_left) === 1 ? "" : "s"
                              } de retraso`}
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                </CardBody>

                <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setContributing(goal);
                      setContribution("");
                      setIsWithdrawal(false);
                    }}
                    disabled={goal.is_archived}
                  >
                    Aportar
                  </Button>

                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={goal.is_archived ? "Reactivar" : "Archivar"}
                      title={goal.is_archived ? "Reactivar" : "Archivar"}
                      onClick={() =>
                        updateMutation.mutate({
                          id: goal.id,
                          body: { is_archived: !goal.is_archived },
                        })
                      }
                    >
                      {goal.is_archived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Editar meta"
                      onClick={() => {
                        setEditing(goal);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Eliminar meta"
                      onClick={() => setDeleting(goal)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--status-critical)]" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <GoalForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        goal={editing}
        currency={currency}
      />

      <Modal
        open={Boolean(contributing)}
        onClose={() => setContributing(null)}
        title={isWithdrawal ? "Retirar de la meta" : "Aportar a la meta"}
        description={contributing?.name}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setContributing(null)}>
              Cancelar
            </Button>
            <Button onClick={submitContribution} loading={contributeMutation.isPending}>
              {isWithdrawal ? "Retirar" : "Aportar"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={!isWithdrawal ? "secondary" : "outline"}
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setIsWithdrawal(false)}
              className="justify-center"
            >
              Aporte
            </Button>
            <Button
              variant={isWithdrawal ? "secondary" : "outline"}
              icon={<Minus className="h-3.5 w-3.5" />}
              onClick={() => setIsWithdrawal(true)}
              className="justify-center"
            >
              Retiro
            </Button>
          </div>

          <Field
            label="Monto"
            required
            hint={
              contributing
                ? `Acumulado actual: ${formatCurrency(contributing.current_amount, currency)}`
                : undefined
            }
          >
            <AmountInput
              value={contribution}
              currency={currency}
              onChange={(event) => setContribution(event.target.value)}
              placeholder="0"
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Enter") submitContribution();
              }}
            />
          </Field>

          <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-secondary">
            El aporte sólo actualiza el avance de la meta. Si además movió dinero entre
            cuentas, registra la transferencia en Movimientos.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar meta"
        message={`Se eliminará la meta «${deleting?.name}» y su avance. Esta acción no se puede deshacer.`}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}
