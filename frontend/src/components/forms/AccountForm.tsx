import { useEffect, useState } from "react";

import { ApiError } from "../../api/client";
import { useCreateAccount, useUpdateAccount } from "../../api/hooks";
import type { Account, AccountType } from "../../api/types";
import { ACCOUNT_TYPE_ICONS, ACCOUNT_TYPE_LABELS } from "../../lib/icons";
import { CATEGORICAL_LIGHT } from "../../lib/palette";
import { Button } from "../ui/Button";
import { AmountInput, Field, Input, Select } from "../ui/Field";
import { Modal } from "../ui/Modal";
import { ColorPicker, IconPicker } from "../ui/Pickers";
import { useToast } from "../ui/Toast";

const CURRENCIES = ["COP", "USD", "EUR", "MXN", "ARS", "CLP", "PEN", "BRL"];

interface FormState {
  name: string;
  type: AccountType;
  initial_balance: string;
  currency: string;
  color: string;
  icon: string;
}

function initialState(account?: Account | null): FormState {
  return {
    name: account?.name ?? "",
    type: (account?.type as AccountType) ?? "bank",
    initial_balance: account ? String(Number(account.initial_balance)) : "0",
    currency: account?.currency ?? "COP",
    color: account?.color ?? CATEGORICAL_LIGHT[0],
    icon: account?.icon ?? ACCOUNT_TYPE_ICONS.bank,
  };
}

export function AccountForm({
  open,
  onClose,
  account,
}: {
  open: boolean;
  onClose: () => void;
  account?: Account | null;
}) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(() => initialState(account));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(account);

  useEffect(() => {
    if (!open) return;
    setForm(initialState(account));
    setErrors({});
  }, [open, account]);

  const onError = (error: unknown) =>
    toast.error(
      error instanceof ApiError ? error.message : "No se pudo guardar la cuenta",
    );

  const createMutation = useCreateAccount({
    onSuccess: () => {
      toast.success("Cuenta creada");
      onClose();
    },
    onError,
  });

  const updateMutation = useUpdateAccount({
    onSuccess: () => {
      toast.success("Cuenta actualizada");
      onClose();
    },
    onError,
  });

  function submit() {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Ponle un nombre a la cuenta";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      name: form.name.trim(),
      type: form.type,
      initial_balance: form.initial_balance || "0",
      currency: form.currency,
      color: form.color,
      icon: form.icon,
    };

    if (isEdit && account) updateMutation.mutate({ id: account.id, body });
    else createMutation.mutate(body);
  }

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Editar cuenta" : "Nueva cuenta"}
      description={
        isEdit
          ? "El saldo actual se recalcula a partir de los movimientos."
          : "El saldo inicial es el punto de partida antes de registrar movimientos."
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={saving}>
            {isEdit ? "Guardar cambios" : "Crear cuenta"}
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
            placeholder="Nequi, Davivienda, Efectivo…"
            maxLength={100}
            autoFocus
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            <Select
              value={form.type}
              onChange={(event) => {
                const type = event.target.value as AccountType;
                setForm((current) => ({
                  ...current,
                  type,
                  // El icono sigue al tipo mientras el usuario no elija otro.
                  icon: ACCOUNT_TYPE_ICONS[type] ?? current.icon,
                }));
              }}
            >
              {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Moneda">
            <Select
              value={form.currency}
              onChange={(event) =>
                setForm((current) => ({ ...current, currency: event.target.value }))
              }
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label="Saldo inicial"
          hint={isEdit ? "Cambiarlo desplaza el saldo actual." : undefined}
        >
          <AmountInput
            value={form.initial_balance}
            currency={form.currency}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                initial_balance: event.target.value,
              }))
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
