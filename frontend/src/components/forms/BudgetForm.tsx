import { useEffect, useState } from "react";

import { ApiError } from "../../api/client";
import { useCategories, useCreateBudget, useUpdateBudget } from "../../api/hooks";
import type { Budget, Category } from "../../api/types";
import { emptyList } from "../../lib/empty";
import { MONTHS_ES } from "../../lib/format";
import { Button } from "../ui/Button";
import { AmountInput, Field, Select } from "../ui/Field";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";

interface FormState {
  category_id: string;
  month: string;
  year: string;
  amount: string;
}

export function BudgetForm({
  open,
  onClose,
  budget,
  period,
  currency = "COP",
  takenCategoryIds = [],
}: {
  open: boolean;
  onClose: () => void;
  budget?: Budget | null;
  period: { month: number; year: number };
  currency?: string;
  /** Categorías que ya tienen presupuesto en el periodo. */
  takenCategoryIds?: number[];
}) {
  const toast = useToast();
  const { data: categoriesData } = useCategories({ type: "expense" });
  const categories = categoriesData ?? emptyList<Category>();

  const [form, setForm] = useState<FormState>({
    category_id: "",
    month: String(period.month),
    year: String(period.year),
    amount: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(budget);

  useEffect(() => {
    if (!open) return;
    setForm({
      category_id: budget ? String(budget.category_id) : "",
      month: String(budget?.month ?? period.month),
      year: String(budget?.year ?? period.year),
      amount: budget ? String(Number(budget.amount)) : "",
    });
    setErrors({});
  }, [open, budget, period.month, period.year]);

  const onError = (error: unknown) =>
    toast.error(
      error instanceof ApiError ? error.message : "No se pudo guardar el presupuesto",
    );

  const createMutation = useCreateBudget({
    onSuccess: () => {
      toast.success("Presupuesto creado");
      onClose();
    },
    onError,
  });

  const updateMutation = useUpdateBudget({
    onSuccess: () => {
      toast.success("Presupuesto actualizado");
      onClose();
    },
    onError,
  });

  function submit() {
    const next: Record<string, string> = {};
    if (!form.category_id) next.category_id = "Elige la categoría";
    if (!form.amount || Number(form.amount) <= 0)
      next.amount = "Ingresa un monto mayor a cero";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      category_id: Number(form.category_id),
      month: Number(form.month),
      year: Number(form.year),
      amount: form.amount,
    };

    if (isEdit && budget) updateMutation.mutate({ id: budget.id, body });
    else createMutation.mutate(body);
  }

  const saving = createMutation.isPending || updateMutation.isPending;

  // Sólo se listan las categorías libres; la propia se mantiene al editar.
  const available = categories.filter(
    (category) =>
      !takenCategoryIds.includes(category.id) || category.id === budget?.category_id,
  );

  const years = Array.from({ length: 7 }, (_, index) => period.year - 2 + index);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Editar presupuesto" : "Nuevo presupuesto"}
      description="Sólo se presupuestan categorías de gasto."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={saving}>
            {isEdit ? "Guardar cambios" : "Crear presupuesto"}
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
        <Field label="Categoría" required error={errors.category_id}>
          <Select
            value={form.category_id}
            onChange={(event) =>
              setForm((current) => ({ ...current, category_id: event.target.value }))
            }
          >
            <option value="">Selecciona…</option>
            {available.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>

        {available.length === 0 ? (
          <p className="rounded-lg bg-[var(--warning-soft)] px-3 py-2 text-xs text-ink">
            Todas tus categorías de gasto ya tienen presupuesto en este periodo.
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-4">
          <Field label="Mes">
            <Select
              value={form.month}
              onChange={(event) =>
                setForm((current) => ({ ...current, month: event.target.value }))
              }
            >
              {MONTHS_ES.map((label, index) => (
                <option key={label} value={index + 1}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Año">
            <Select
              value={form.year}
              onChange={(event) =>
                setForm((current) => ({ ...current, year: event.target.value }))
              }
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Monto mensual" required error={errors.amount}>
          <AmountInput
            value={form.amount}
            currency={currency}
            onChange={(event) =>
              setForm((current) => ({ ...current, amount: event.target.value }))
            }
            placeholder="0"
          />
        </Field>
      </form>
    </Modal>
  );
}
