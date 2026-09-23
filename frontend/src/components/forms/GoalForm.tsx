import { useEffect, useState } from "react";

import { ApiError } from "../../api/client";
import { useCreateGoal, useUpdateGoal } from "../../api/hooks";
import type { Goal } from "../../api/types";
import { fromDateInput, toDateInput } from "../../lib/format";
import { CATEGORICAL_LIGHT } from "../../lib/palette";
import { Button } from "../ui/Button";
import { AmountInput, Field, Input } from "../ui/Field";
import { Modal } from "../ui/Modal";
import { ColorPicker, IconPicker } from "../ui/Pickers";
import { useToast } from "../ui/Toast";

interface FormState {
  name: string;
  target_amount: string;
  current_amount: string;
  target_date: string;
  color: string;
  icon: string;
}

function initialState(goal?: Goal | null): FormState {
  return {
    name: goal?.name ?? "",
    target_amount: goal ? String(Number(goal.target_amount)) : "",
    current_amount: goal ? String(Number(goal.current_amount)) : "0",
    target_date: toDateInput(goal?.target_date),
    color: goal?.color ?? CATEGORICAL_LIGHT[6],
    icon: goal?.icon ?? "target",
  };
}

export function GoalForm({
  open,
  onClose,
  goal,
  currency = "COP",
}: {
  open: boolean;
  onClose: () => void;
  goal?: Goal | null;
  currency?: string;
}) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(() => initialState(goal));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(goal);

  useEffect(() => {
    if (!open) return;
    setForm(initialState(goal));
    setErrors({});
  }, [open, goal]);

  const onError = (error: unknown) =>
    toast.error(error instanceof ApiError ? error.message : "No se pudo guardar la meta");

  const createMutation = useCreateGoal({
    onSuccess: () => {
      toast.success("Meta creada");
      onClose();
    },
    onError,
  });

  const updateMutation = useUpdateGoal({
    onSuccess: () => {
      toast.success("Meta actualizada");
      onClose();
    },
    onError,
  });

  function submit() {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Ponle un nombre a la meta";
    if (!form.target_amount || Number(form.target_amount) <= 0)
      next.target_amount = "Ingresa un objetivo mayor a cero";
    if (Number(form.current_amount) < 0)
      next.current_amount = "El acumulado no puede ser negativo";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      name: form.name.trim(),
      target_amount: form.target_amount,
      current_amount: form.current_amount || "0",
      target_date: form.target_date ? fromDateInput(form.target_date) : null,
      color: form.color,
      icon: form.icon,
    };

    if (isEdit && goal) updateMutation.mutate({ id: goal.id, body });
    else createMutation.mutate(body);
  }

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Editar meta" : "Nueva meta de ahorro"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={saving}>
            {isEdit ? "Guardar cambios" : "Crear meta"}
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
        <Field label="Nombre" required error={errors.name}>
          <Input
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            placeholder="Viaje, fondo de emergencia…"
            maxLength={100}
            autoFocus
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Objetivo" required error={errors.target_amount}>
            <AmountInput
              value={form.target_amount}
              currency={currency}
              onChange={(event) =>
                setForm((current) => ({ ...current, target_amount: event.target.value }))
              }
              placeholder="0"
            />
          </Field>

          <Field label="Ya ahorrado" error={errors.current_amount}>
            <AmountInput
              value={form.current_amount}
              currency={currency}
              onChange={(event) =>
                setForm((current) => ({ ...current, current_amount: event.target.value }))
              }
            />
          </Field>
        </div>

        <Field label="Fecha objetivo" hint="Opcional. Sirve para calcular el ritmo.">
          <Input
            type="date"
            value={form.target_date}
            onChange={(event) =>
              setForm((current) => ({ ...current, target_date: event.target.value }))
            }
          />
        </Field>

        <Field label="Color">
          <ColorPicker
            value={form.color}
            onChange={(color) => setForm((current) => ({ ...current, color }))}
          />
        </Field>

        <Field label="Icono">
          <IconPicker
            value={form.icon}
            onChange={(icon) => setForm((current) => ({ ...current, icon }))}
          />
        </Field>
      </form>
    </Modal>
  );
}
