import { useEffect, useState } from "react";

import { ApiError } from "../../api/client";
import { useCategories, useCreateCategory, useUpdateCategory } from "../../api/hooks";
import type { Category, CategoryType } from "../../api/types";
import { emptyList } from "../../lib/empty";
import { CATEGORICAL_LIGHT } from "../../lib/palette";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Field, Input, Select } from "../ui/Field";
import { Modal } from "../ui/Modal";
import { ColorPicker, IconPicker } from "../ui/Pickers";
import { useToast } from "../ui/Toast";

interface FormState {
  name: string;
  type: CategoryType;
  parent_id: string;
  color: string;
  icon: string;
}

function initialState(category?: Category | null, defaultType?: CategoryType): FormState {
  return {
    name: category?.name ?? "",
    type: (category?.type as CategoryType) ?? defaultType ?? "expense",
    parent_id: category?.parent_id ? String(category.parent_id) : "",
    color: category?.color ?? CATEGORICAL_LIGHT[0],
    icon: category?.icon ?? "ellipsis",
  };
}

export function CategoryForm({
  open,
  onClose,
  category,
  defaultType,
}: {
  open: boolean;
  onClose: () => void;
  category?: Category | null;
  defaultType?: CategoryType;
}) {
  const toast = useToast();
  const { data: allData } = useCategories();
  const all = allData ?? emptyList<Category>();

  const [form, setForm] = useState<FormState>(() => initialState(category, defaultType));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(category);

  useEffect(() => {
    if (!open) return;
    setForm(initialState(category, defaultType));
    setErrors({});
  }, [open, category, defaultType]);

  // Padres posibles: mismo tipo, sin padre propio (un solo nivel) y nunca
  // la categoría que se está editando.
  const parentOptions = all.filter(
    (item) =>
      item.type === form.type &&
      item.parent_id === null &&
      item.id !== category?.id,
  );

  const onError = (error: unknown) =>
    toast.error(
      error instanceof ApiError ? error.message : "No se pudo guardar la categoría",
    );

  const createMutation = useCreateCategory({
    onSuccess: () => {
      toast.success("Categoría creada");
      onClose();
    },
    onError,
  });

  const updateMutation = useUpdateCategory({
    onSuccess: () => {
      toast.success("Categoría actualizada");
      onClose();
    },
    onError,
  });

  function submit() {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Ponle un nombre";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      name: form.name.trim(),
      type: form.type,
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      color: form.color,
      icon: form.icon,
    };

    if (isEdit && category) updateMutation.mutate({ id: category.id, body });
    else createMutation.mutate(body);
  }

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Editar categoría" : "Nueva categoría"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={saving}>
            {isEdit ? "Guardar cambios" : "Crear categoría"}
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
          {(["expense", "income"] as CategoryType[]).map((type) => {
            const active = form.type === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() =>
                  setForm((current) => ({ ...current, type, parent_id: "" }))
                }
                aria-pressed={active}
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-line text-ink-secondary hover:bg-surface-2 hover:text-ink",
                )}
              >
                {type === "expense" ? "Gasto" : "Ingreso"}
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
            placeholder="Alimentación, Salario…"
            maxLength={100}
            autoFocus
          />
        </Field>

        <Field
          label="Categoría padre"
          hint="Opcional. Sólo se admite un nivel de subcategorías."
        >
          <Select
            value={form.parent_id}
            onChange={(event) =>
              setForm((current) => ({ ...current, parent_id: event.target.value }))
            }
          >
            <option value="">Sin padre (categoría principal)</option>
            {parentOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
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
