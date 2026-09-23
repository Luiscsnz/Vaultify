import { useEffect, useMemo, useState } from "react";

import { ApiError } from "../../api/client";
import {
  useAccounts,
  useCategories,
  useCreateRecurring,
  useUpdateRecurring,
} from "../../api/hooks";
import type { Account, Category, Frequency, RecurringTransaction } from "../../api/types";
import { emptyList } from "../../lib/empty";
import { fromDateInput, toDateInput } from "../../lib/format";
import { FREQUENCY_LABELS } from "../../lib/icons";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { AmountInput, Field, Input, Select, Textarea } from "../ui/Field";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";

interface FormState {
  name: string;
  type: "income" | "expense";
  account_id: string;
  category_id: string;
  amount: string;
  frequency: Frequency;
  interval: string;
  start_date: string;
  end_date: string;
  notes: string;
}

function initialState(item?: RecurringTransaction | null): FormState {
  return {
    name: item?.name ?? "",
    type: (item?.type as "income" | "expense") ?? "expense",
    account_id: item ? String(item.account_id) : "",
    category_id: item?.category_id ? String(item.category_id) : "",
    amount: item ? String(Number(item.amount)) : "",
    frequency: (item?.frequency as Frequency) ?? "monthly",
    interval: String(item?.interval ?? 1),
    start_date: toDateInput(item?.start_date ?? new Date()),
    end_date: toDateInput(item?.end_date),
    notes: item?.notes ?? "",
  };
}

export function RecurringForm({
  open,
  onClose,
  recurring,
}: {
  open: boolean;
  onClose: () => void;
  recurring?: RecurringTransaction | null;
}) {
  const toast = useToast();
  const { data: accountsData } = useAccounts();
  const { data: categoriesData } = useCategories();

  const accounts = accountsData ?? emptyList<Account>();
  const categories = categoriesData ?? emptyList<Category>();

  const [form, setForm] = useState<FormState>(() => initialState(recurring));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(recurring);

  useEffect(() => {
    if (!open) return;
    setForm(initialState(recurring));
    setErrors({});
  }, [open, recurring]);

  const availableCategories = useMemo(
    () => categories.filter((category) => category.type === form.type),
    [categories, form.type],
  );

  const onError = (error: unknown) =>
    toast.error(
      error instanceof ApiError ? error.message : "No se pudo guardar la programación",
    );

  const createMutation = useCreateRecurring({
    onSuccess: () => {
      toast.success("Movimiento recurrente creado");
      onClose();
    },
    onError,
  });

  const updateMutation = useUpdateRecurring({
    onSuccess: () => {
      toast.success("Movimiento recurrente actualizado");
      onClose();
    },
    onError,
  });

  function submit() {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Ponle un nombre";
    if (!form.account_id) next.account_id = "Elige la cuenta";
    if (!form.category_id) next.category_id = "Elige la categoría";
    if (!form.amount || Number(form.amount) <= 0)
      next.amount = "Ingresa un monto mayor a cero";
    if (!form.start_date) next.start_date = "Elige la fecha de inicio";
    if (form.end_date && form.end_date < form.start_date)
      next.end_date = "No puede ser anterior al inicio";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      name: form.name.trim(),
      type: form.type,
      account_id: Number(form.account_id),
      category_id: Number(form.category_id),
      amount: form.amount,
      frequency: form.frequency,
      interval: Number(form.interval) || 1,
      start_date: fromDateInput(form.start_date),
      end_date: form.end_date ? fromDateInput(form.end_date) : null,
      notes: form.notes.trim() || null,
    };

    if (isEdit && recurring) updateMutation.mutate({ id: recurring.id, body });
    else createMutation.mutate(body);
  }

  const saving = createMutation.isPending || updateMutation.isPending;
  const selectedAccount = accounts.find((item) => String(item.id) === form.account_id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Editar recurrente" : "Nuevo movimiento recurrente"}
      description="No mueve dinero por sí solo: genera los movimientos cuando ejecutas los pendientes."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={saving}>
            {isEdit ? "Guardar cambios" : "Programar"}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          {(["expense", "income"] as const).map((type) => {
            const active = form.type === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() =>
                  setForm((current) => ({ ...current, type, category_id: "" }))
                }
                aria-pressed={active}
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-line text-ink-secondary hover:bg-surface-2 hover:text-ink",
                )}
              >
                {type === "expense" ? "Gasto fijo" : "Ingreso fijo"}
              </button>
            );
          })}
        </div>

        <Field label="Nombre" required error={errors.name}>
          <Input
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            placeholder="Arriendo, Netflix, Nómina…"
            maxLength={100}
            autoFocus
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Monto" required error={errors.amount}>
            <AmountInput
              value={form.amount}
              currency={selectedAccount?.currency ?? "COP"}
              onChange={(event) =>
                setForm((current) => ({ ...current, amount: event.target.value }))
              }
              placeholder="0"
            />
          </Field>

          <Field label="Cuenta" required error={errors.account_id}>
            <Select
              value={form.account_id}
              onChange={(event) =>
                setForm((current) => ({ ...current, account_id: event.target.value }))
              }
            >
              <option value="">Selecciona…</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Categoría" required error={errors.category_id}>
          <Select
            value={form.category_id}
            onChange={(event) =>
              setForm((current) => ({ ...current, category_id: event.target.value }))
            }
          >
            <option value="">Selecciona…</option>
            {availableCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Frecuencia">
            <Select
              value={form.frequency}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  frequency: event.target.value as Frequency,
                }))
              }
            >
              {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Cada" hint="1 = cada periodo; 2 = cada dos periodos">
            <Input
              type="number"
              min={1}
              max={365}
              value={form.interval}
              onChange={(event) =>
                setForm((current) => ({ ...current, interval: event.target.value }))
              }
              className="tabular"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Inicio" required error={errors.start_date}>
            <Input
              type="date"
              value={form.start_date}
              onChange={(event) =>
                setForm((current) => ({ ...current, start_date: event.target.value }))
              }
            />
          </Field>

          <Field label="Fin" hint="Opcional" error={errors.end_date}>
            <Input
              type="date"
              value={form.end_date}
              onChange={(event) =>
                setForm((current) => ({ ...current, end_date: event.target.value }))
              }
            />
          </Field>
        </div>

        {isEdit ? (
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-secondary">
            Cambiar la fecha de inicio reprograma la próxima ejecución.
          </p>
        ) : null}

        <Field label="Notas">
          <Textarea
            value={form.notes}
            onChange={(event) =>
              setForm((current) => ({ ...current, notes: event.target.value }))
            }
            placeholder="Detalle adicional…"
          />
        </Field>
      </form>
    </Modal>
  );
}
