import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Pencil,
  Plus,
  Trash2,
  WalletCards,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../api/client";
import { useAccounts, useDeleteAccount, useMe, useUpdateAccount } from "../api/hooks";
import type { Account } from "../api/types";
import { AccountForm } from "../components/forms/AccountForm";
import { StatTile } from "../components/domain/StatTile";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardBody } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../components/ui/EmptyState";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { formatCurrency, toNumber } from "../lib/format";
import { accountTypeLabel, iconFor } from "../lib/icons";

export function AccountsPage() {
  const toast = useToast();
  const { data: me } = useMe();
  const [showArchived, setShowArchived] = useState(false);

  const { data, isLoading, isError, error, refetch } = useAccounts(showArchived);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);

  const updateMutation = useUpdateAccount({
    onSuccess: (account) =>
      toast.success(account.is_archived ? "Cuenta archivada" : "Cuenta reactivada"),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo actualizar"),
  });

  const deleteMutation = useDeleteAccount({
    onSuccess: () => {
      toast.success("Cuenta eliminada");
      setDeleting(null);
    },
    onError: (err) => {
      // 409 = la cuenta tiene movimientos; se ofrece archivar en su lugar.
      toast.error(err instanceof ApiError ? err.message : "No se pudo eliminar");
      setDeleting(null);
    },
  });

  const currency = me?.currency ?? "COP";
  const accounts = data ?? [];
  const activeAccounts = accounts.filter((account) => !account.is_archived);
  const totalBalance = activeAccounts.reduce(
    (sum, account) => sum + toNumber(account.balance),
    0,
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Patrimonio total"
          value={formatCurrency(totalBalance, currency)}
          icon={WalletCards}
          footer={
            <span className="text-xs text-ink-muted">
              Suma de las cuentas activas
            </span>
          }
        />
        <StatTile
          label="Cuentas activas"
          value={activeAccounts.length}
          footer={
            <span className="text-xs text-ink-muted">
              {accounts.length - activeAccounts.length} archivada
              {accounts.length - activeAccounts.length === 1 ? "" : "s"}
            </span>
          }
        />
        <StatTile
          label="Movimientos registrados"
          value={accounts.reduce((sum, account) => sum + account.transaction_count, 0)}
          footer={
            <Link
              to="/movimientos"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Ver movimientos <ArrowRight className="h-3 w-3" />
            </Link>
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
          Nueva cuenta
        </Button>
      </div>

      {isError ? (
        <Card>
          <ErrorState
            message={
              error instanceof Error ? error.message : "No se pudieron cargar las cuentas"
            }
            onRetry={refetch}
          />
        </Card>
      ) : isLoading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !accounts.length ? (
        <Card>
          <EmptyState
            icon={WalletCards}
            title="Sin cuentas"
            message="Crea una cuenta por cada lugar donde tengas dinero: banco, efectivo, tarjetas."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Crear la primera cuenta
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => {
            const Icon = iconFor(account.icon);
            const balance = toNumber(account.balance);
            const color = account.color ?? "#898781";

            return (
              <Card key={account.id} className="flex flex-col">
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
                          {account.name}
                        </p>
                        <p className="text-xs text-ink-secondary">
                          {accountTypeLabel(account.type)} · {account.currency}
                        </p>
                      </div>
                    </div>

                    {account.is_archived ? <Badge tone="muted">Archivada</Badge> : null}
                  </div>

                  <div className="mt-4">
                    <p className="text-xs uppercase tracking-wide text-ink-secondary">
                      Saldo actual
                    </p>
                    <p
                      className={`tabular mt-0.5 text-xl font-semibold ${
                        balance < 0 ? "text-[var(--expense)]" : "text-ink"
                      }`}
                    >
                      {formatCurrency(balance, account.currency)}
                    </p>
                    <p className="tabular mt-1 text-xs text-ink-muted">
                      Inicial {formatCurrency(account.initial_balance, account.currency)} ·{" "}
                      {account.transaction_count} movimiento
                      {account.transaction_count === 1 ? "" : "s"}
                    </p>
                  </div>
                </CardBody>

                <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-3">
                  <Link
                    to={`/movimientos?cuenta=${account.id}`}
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Ver movimientos
                  </Link>

                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={account.is_archived ? "Reactivar" : "Archivar"}
                      title={account.is_archived ? "Reactivar" : "Archivar"}
                      loading={
                        updateMutation.isPending &&
                        updateMutation.variables?.id === account.id
                      }
                      onClick={() =>
                        updateMutation.mutate({
                          id: account.id,
                          body: { is_archived: !account.is_archived },
                        })
                      }
                    >
                      {account.is_archived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Editar cuenta"
                      onClick={() => {
                        setEditing(account);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Eliminar cuenta"
                      onClick={() => setDeleting(account)}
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

      <AccountForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        account={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar cuenta"
        message={
          deleting?.transaction_count
            ? `«${deleting.name}» tiene ${deleting.transaction_count} movimiento(s). ` +
              "Al eliminarla se borran también esos movimientos. Si sólo quieres dejar de usarla, archívala."
            : `Se eliminará la cuenta «${deleting?.name}». Esta acción no se puede deshacer.`
        }
        confirmLabel={deleting?.transaction_count ? "Eliminar todo" : "Eliminar"}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          deleteMutation.mutate({
            id: deleting.id,
            // La API exige confirmación explícita cuando hay movimientos.
            force: deleting.transaction_count > 0,
          })
        }
      />
    </div>
  );
}
