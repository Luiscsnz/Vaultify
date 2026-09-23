import { Monitor, Moon, Save, Sun, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

import { ApiError, session } from "../api/client";
import { useMe, useUpdateMe, useUsers } from "../api/hooks";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Field, Input, Select } from "../components/ui/Field";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { useTheme } from "../hooks/useTheme";
import { formatDateTime } from "../lib/format";
import { cn } from "../lib/utils";

const CURRENCIES = ["COP", "USD", "EUR", "MXN", "ARS", "CLP", "PEN", "BRL"];
const TIMEZONES = [
  "America/Bogota",
  "America/Mexico_City",
  "America/Lima",
  "America/Santiago",
  "America/Argentina/Buenos_Aires",
  "America/Sao_Paulo",
  "America/New_York",
  "Europe/Madrid",
  "UTC",
];

export function SettingsPage() {
  const toast = useToast();
  const { theme, setTheme } = useTheme();
  const { data: me, isLoading } = useMe();
  const { data: users } = useUsers();

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    username: "",
    email: "",
    currency: "COP",
    timezone: "America/Bogota",
  });

  useEffect(() => {
    if (!me) return;
    setForm({
      first_name: me.first_name ?? "",
      last_name: me.last_name ?? "",
      username: me.username ?? "",
      email: me.email,
      currency: me.currency ?? "COP",
      timezone: me.timezone ?? "America/Bogota",
    });
  }, [me]);

  const updateMutation = useUpdateMe({
    onSuccess: () => toast.success("Perfil actualizado"),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo guardar el perfil"),
  });

  function submit() {
    if (!form.email.trim()) {
      toast.error("El correo es obligatorio");
      return;
    }
    updateMutation.mutate({
      first_name: form.first_name.trim() || null,
      last_name: form.last_name.trim() || null,
      username: form.username.trim() || null,
      email: form.email.trim(),
      currency: form.currency,
      timezone: form.timezone,
    });
  }

  const activeUserId = session.getUserId();

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Perfil"
            subtitle="Datos del usuario y moneda con la que se muestran los montos"
          />
          <CardBody>
            {isLoading ? (
              <LoadingBlock />
            ) : (
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  submit();
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nombre">
                    <Input
                      value={form.first_name}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          first_name: event.target.value,
                        }))
                      }
                      placeholder="Tu nombre"
                    />
                  </Field>

                  <Field label="Apellido">
                    <Input
                      value={form.last_name}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          last_name: event.target.value,
                        }))
                      }
                      placeholder="Tu apellido"
                    />
                  </Field>
                </div>

                <Field label="Usuario">
                  <Input
                    value={form.username}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, username: event.target.value }))
                    }
                    placeholder="usuario"
                  />
                </Field>

                <Field label="Correo" required>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, email: event.target.value }))
                    }
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Moneda"
                    hint="Se aplica a los totales y reportes"
                  >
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

                  <Field label="Zona horaria">
                    <Select
                      value={form.timezone}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, timezone: event.target.value }))
                      }
                    >
                      {TIMEZONES.map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    icon={<Save className="h-3.5 w-3.5" />}
                    loading={updateMutation.isPending}
                  >
                    Guardar cambios
                  </Button>
                </div>
              </form>
            )}
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Apariencia" subtitle="Cómo se ve la aplicación" />
            <CardBody>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "light", label: "Claro", icon: Sun },
                    { value: "dark", label: "Oscuro", icon: Moon },
                  ] as const
                ).map((option) => {
                  const active = theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTheme(option.value)}
                      aria-pressed={active}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition-colors",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-line text-ink-secondary hover:bg-surface-2 hover:text-ink",
                      )}
                    >
                      <option.icon className="h-4 w-4" aria-hidden="true" />
                      {option.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem("vaultify:theme");
                    setTheme(
                      window.matchMedia("(prefers-color-scheme: dark)").matches
                        ? "dark"
                        : "light",
                    );
                    toast.info("Se seguirá el tema del sistema");
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-line px-3 py-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <Monitor className="h-4 w-4" aria-hidden="true" />
                  Sistema
                </button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Sesión"
              subtitle="Mientras no exista login, se elige el usuario activo aquí"
            />
            <CardBody className="space-y-4">
              <Field
                label="Usuario activo"
                hint="El frontend envía este id a la API en el header X-User-Id."
              >
                <Select
                  value={activeUserId ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    session.setUserId(value ? Number(value) : null);
                    // Cambiar de usuario cambia todos los datos: se recarga
                    // para descartar la caché del anterior.
                    window.location.reload();
                  }}
                >
                  <option value="">Automático (primer usuario)</option>
                  {(users ?? []).map((user) => (
                    <option key={user.id} value={user.id}>
                      #{user.id} · {user.email}
                    </option>
                  ))}
                </Select>
              </Field>

              {me ? (
                <dl className="space-y-1.5 rounded-lg bg-surface-2 px-3 py-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-secondary">Usuario</dt>
                    <dd className="tabular font-medium text-ink">#{me.id}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-secondary">Creado</dt>
                    <dd className="text-ink">{formatDateTime(me.created_at)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-secondary">Actualizado</dt>
                    <dd className="text-ink">{formatDateTime(me.updated_at)}</dd>
                  </div>
                </dl>
              ) : null}

              <p className="flex gap-2 rounded-lg bg-[var(--warning-soft)] px-3 py-2.5 text-xs text-ink">
                <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  No hay autenticación: cualquiera con acceso a la API puede leer estos
                  datos. Añade el login antes de exponerla fuera de tu red.
                </span>
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
