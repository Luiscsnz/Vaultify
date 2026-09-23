import { ArrowLeftRight, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  useAccounts,
  useCategories,
  useCreateTransaction,
  useUpdateTransaction,
} from "../../api/hooks";
import { ApiError } from "../../api/client";
import type { Account, Category, Transaction, TransactionType } from "../../api/types";
import { emptyList } from "../../lib/empty";
import { fromDateInput, toDateInput } from "../../lib/format";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { AmountInput, Field, Input, Select, Textarea } from "../ui/Field";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";

const TYPES: { value: TransactionType; label: string; icon: typeof ArrowUpRight }[] = [
  { value: "expense", label: "Gasto", icon: ArrowDownRight },
  { value: "income", label: "Ingreso", icon: ArrowUpRight },
  { value: "transfer", label: "Transferencia", icon: ArrowLeftRight },
];

interface FormState {
  type: TransactionType;
  account_id: string;
  to_account_id: string;
  category_id: string;
  amount: string;
  transaction_date: string;
  description: string;
  notes: string;
}

function initialState(transaction?: Transaction | null): FormState {
  return {
    type: (transaction?.type as TransactionType) ?? "expense",
    account_id: transaction ? String(transaction.account_id) : "",
    to_account_id: transaction?.to_account_id ? String(transaction.to_account_id) : "",
    category_id: transaction?.category_id ? String(transaction.category_id) : "",
    amount: transaction ? String(Number(transaction.amount)) : "",
    transaction_date: toDateInput(transaction?.transaction_date ?? new Date()),
    description: transaction?.description ?? "",
    notes: transaction?.notes ?? "",
  };
}

export function TransactionForm({
  open,
  onClose,
  transaction,
  defaultAccountId,
}: {
  open: boolean;
  onClose: () => void;
  transaction?: Transaction | null;
  defaultAccountId?: number;
}) {
  const toast = useToast();
  const { data: accountsData } = useAccounts();
  const { data: categoriesData } = useCategories();

  const accounts = accountsData ?? emptyList<Account>();
  const categories = categoriesData ?? emptyList<Category>();

  const [form, setForm] = useState<FormState>(() => initialState(transaction));
  const [errors, setErrors] = useState<Record<string, string>>({});

  // El efecto de reset no debe depender de la lista de cuentas: sólo la
  // consulta para elegir un valor por defecto al abrir.
  const accountsRef = useRef(accounts);
  accountsRef.current = accounts;

  const isEdit = Boolean(transaction);
  const isTransfer = form.type === "transfer";

  // Al abrir se reconstruye el estado: el modal se reutiliza para crear y
  // para editar cualquier movimiento.
  useEffect(() => {
    if (!open) return;
    const base = initialState(transaction);
    setForm({
      ...base,
      account_id:
        base.account_id ||
        (defaultAccountId
          ? String(defaultAccountId)
          : String(accountsRef.current[0]?.id ?? "")),
    });
    setErrors({});
  }, [open, transaction, defaultAccountId]);

  const availableCategories = useMemo(
    () => categories.filter((category) => category.type === form.type),
    [categories, form.type],
  );

  // Cambiar de tipo invalida la categoría elegida: son listas distintas.
  useEffect(() => {
    if (isTransfer) return;
    if (
      form.category_id &&
      !availableCategories.some((category) => String(category.id) === form.category_id)
    ) {
      setForm((current) => ({ ...current, category_id: "" }));
    }
  }, [availableCategories, form.category_id, isTransfer]);

  const createMutation = useCreateTransaction({
    onSuccess: () => {
      toast.success("Movimiento registrado");
      onClose();
    },
    onError: (error) => handleError(error),
  });

  const updateMutation = useUpdateTransaction({
    onSuccess: () => {
      toast.success("Movimiento actualizado");
      onClose();
    },
    onError: (error) => handleError(error),
  });

  function handleError(error: unknown) {
    const message =
      error instanceof ApiError ? error.message : "No se pudo guardar el movimiento";
    toast.error(message);
  }

  function validate(): boolean {
    const next: Record<string, string> = {};

    if (!form.account_id) next.account_id = "Elige la cuenta";
    if (!form.amount || Number(form.amount) <= 0) next.amount = "Ingresa un monto mayor a cero";
    if (!form.transaction_date) next.transaction_date = "Elige la fecha";

    if (isTransfer) {
      if (!form.to_account_id) next.to_account_id = "Elige la cuenta destino";
      else if (form.to_account_id === form.account_id)
        next.to_account_id = "Debe ser distinta de la cuenta origen";
    } else if (!form.category_id) {
      next.category_id = "Elige la categoría";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit() {
    if (!validate()) return;

    const body: Record<string, unknown> = {
      account_id: Number(form.account_id),
      type: form.type,
      amount: form.amount,
      transaction_date: fromDateInput(form.transaction_date),
      description: form.description.trim() || null,
      notes: form.notes.trim() || null,
      category_id: isTransfer ? null : Number(form.category_id),
      to_account_id: isTransfer ? Number(form.to_account_id) : null,
    };

    if (isEdit && transaction) {
      updateMutation.mutate({ id: transaction.id, body });
    } else {
      createMutation.mutate(body);
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending;
  const selectedAccount = accounts.find((item) => String(item.id) === form.account_id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Editar movimiento" : "Nuevo movimiento"}
      description={
        isTransfer
          ? "Mueve dinero entre tus cuentas sin afectar ingresos ni gastos."
          : undefined
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={saving}>
            {isEdit ? "Guardar cambios" : "Registrar"}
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
        {/* Selector de tipo: define qué campos aplican. */}
        <div className="grid grid-cols-3 gap-2">
          {TYPES.map((item) => {
            const active = form.type === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setForm((current) => ({ ...current, type: item.value }))}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-line text-ink-secondary hover:bg-surface-2 hover:text-ink",
                )}
                aria-pressed={active}
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Monto" required error={errors.amount}>
            <AmountInput
              value={form.amount}
              currency={selectedAccount?.currency ?? "COP"}
              onChange={(event) =>
                setForm((current) => ({ ...current, amount: event.target.value }))
              }
              placeholder="0"
              autoFocus
            />
          </Field>

          <Field label="Fecha" required error={errors.transaction_date}>
            <Input
              type="date"
              value={form.transaction_date}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  transaction_date: event.target.value,
                }))
              }
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={isTransfer ? "Cuenta origen" : "Cuenta"}
            required
            error={errors.account_id}
          >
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

          {isTransfer ? (
            <Field label="Cuenta destino" required error={errors.to_account_id}>
              <Select
                value={form.to_account_id}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    to_account_id: event.target.value,
                  }))
                }
              >
                <option value="">Selecciona…</option>
                {accounts
                  .filter((account) => String(account.id) !== form.account_id)
                  .map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
              </Select>
            </Field>
          ) : (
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
          )}
        </div>

        {!isTransfer && availableCategories.length === 0 ? (
          <p className="rounded-lg bg-[var(--warning-soft)] px-3 py-2 text-xs text-ink">
            No tienes categorías de {form.type === "income" ? "ingreso" : "gasto"}. Créalas
            en la sección Categorías.
          </p>
        ) : null}

        <Field label="Descripción" hint="Opcional, pero ayuda a buscar después">
          <Input
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({ ...current, description: event.target.value }))
            }
            placeholder={isTransfer ? "Traslado a ahorros" : "Mercado del mes"}
            maxLength={255}
          />
        </Field>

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
