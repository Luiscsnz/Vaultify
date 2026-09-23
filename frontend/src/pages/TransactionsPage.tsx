import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Inbox,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { ApiError } from "../api/client";
import {
  useAccounts,
  useCategories,
  useDeleteTransaction,
  useMe,
  useTransactions,
} from "../api/hooks";
import type { Account, Category, Transaction, TransactionFilters } from "../api/types";
import { Amount } from "../components/domain/Money";
import { TransactionForm } from "../components/forms/TransactionForm";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardBody } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../components/ui/EmptyState";
import { Field, Input, Select } from "../components/ui/Field";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { emptyList } from "../lib/empty";
import { formatDate, fromDateInput } from "../lib/format";
import { iconFor, TRANSACTION_TYPE_LABELS } from "../lib/icons";
import { cn } from "../lib/utils";

const PAGE_SIZE = 25;

export function TransactionsPage() {
  const toast = useToast();
  const { data: me } = useMe();
  const { data: accountsData } = useAccounts(true);
  const { data: categoriesData } = useCategories({ includeArchived: true });

  const accounts = accountsData ?? emptyList<Account>();
  const categories = categoriesData ?? emptyList<Category>();

  // Permite llegar desde otra vista con la cuenta ya filtrada
  // (por ejemplo «Ver movimientos» en la lista de cuentas).
  const [searchParams] = useSearchParams();
  const accountParam = Number(searchParams.get("cuenta"));

  const [showFilters, setShowFilters] = useState(() =>
    Number.isFinite(accountParam) && accountParam > 0,
  );
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(0);

  const [filters, setFilters] = useState<TransactionFilters>(() => ({
    order_by: "date_desc",
    account_id:
      Number.isFinite(accountParam) && accountParam > 0 ? accountParam : undefined,
  }));

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  const query = useMemo<TransactionFilters>(
    () => ({ ...filters, limit: PAGE_SIZE, offset: page * PAGE_SIZE }),
    [filters, page],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useTransactions(query);

  const deleteMutation = useDeleteTransaction({
    onSuccess: () => {
      toast.success("Movimiento eliminado");
      setDeleting(null);
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo eliminar"),
  });

  const currency = me?.currency ?? "COP";
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function updateFilter(patch: Partial<TransactionFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(0);
  }

  function applySearch() {
    updateFilter({ search: searchInput.trim() || undefined });
  }

  function clearFilters() {
    setFilters({ order_by: "date_desc" });
    setSearchInput("");
    setPage(0);
  }

  const activeFilterCount = [
    filters.account_id,
    filters.category_id,
    filters.type,
    filters.date_from,
    filters.date_to,
    filters.min_amount,
    filters.max_amount,
    filters.search,
  ].filter((value) => value !== undefined && value !== "").length;

  return (
    <div className="space-y-5">
      {/* Los filtros van en una fila sobre la tabla. */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") applySearch();
            }}
            onBlur={applySearch}
            placeholder="Buscar en descripción y notas…"
            className="pl-9"
          />
        </div>

        <Select
          value={filters.order_by ?? "date_desc"}
          onChange={(event) =>
            updateFilter({ order_by: event.target.value as TransactionFilters["order_by"] })
          }
          className="w-auto min-w-[150px]"
        >
          <option value="date_desc">Fecha, recientes</option>
          <option value="date_asc">Fecha, antiguos</option>
          <option value="amount_desc">Monto, mayor</option>
          <option value="amount_asc">Monto, menor</option>
        </Select>

        <Button
          variant={showFilters || activeFilterCount ? "secondary" : "outline"}
          icon={<Filter className="h-3.5 w-3.5" />}
          onClick={() => setShowFilters((current) => !current)}
        >
          Filtros
          {activeFilterCount ? (
            <span className="ml-1 rounded-full bg-[var(--accent)] px-1.5 text-[10px] font-semibold text-white">
              {activeFilterCount}
            </span>
          ) : null}
        </Button>

        <Button
          icon={<Plus className="h-3.5 w-3.5" />}
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Registrar
        </Button>
      </div>

      {showFilters ? (
        <Card>
          <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Tipo">
              <Select
                value={filters.type ?? ""}
                onChange={(event) =>
                  updateFilter({
                    type: (event.target.value || undefined) as TransactionFilters["type"],
                  })
                }
              >
                <option value="">Todos</option>
                {Object.entries(TRANSACTION_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Cuenta">
              <Select
                value={filters.account_id ?? ""}
                onChange={(event) =>
                  updateFilter({
                    account_id: event.target.value ? Number(event.target.value) : undefined,
                  })
                }
              >
                <option value="">Todas</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Categoría">
              <Select
                value={filters.category_id ?? ""}
                onChange={(event) =>
                  updateFilter({
                    category_id: event.target.value
                      ? Number(event.target.value)
                      : undefined,
                  })
                }
              >
                <option value="">Todas</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Monto mínimo">
              <Input
                type="number"
                min={0}
                value={filters.min_amount ?? ""}
                onChange={(event) =>
                  updateFilter({ min_amount: event.target.value || undefined })
                }
                placeholder="0"
                className="tabular"
              />
            </Field>

            <Field label="Desde">
              <Input
                type="date"
                onChange={(event) =>
                  updateFilter({
                    date_from: event.target.value
                      ? fromDateInput(event.target.value)
                      : undefined,
                  })
                }
              />
            </Field>

            <Field label="Hasta">
              <Input
                type="date"
                onChange={(event) =>
                  updateFilter({
                    date_to: event.target.value
                      ? fromDateInput(event.target.value)
                      : undefined,
                  })
                }
              />
            </Field>

            <Field label="Monto máximo">
              <Input
                type="number"
                min={0}
                value={filters.max_amount ?? ""}
                onChange={(event) =>
                  updateFilter({ max_amount: event.target.value || undefined })
                }
                placeholder="Sin límite"
                className="tabular"
              />
            </Field>

            <div className="flex items-end">
              <Button
                variant="ghost"
                icon={<X className="h-3.5 w-3.5" />}
                onClick={clearFilters}
                disabled={!activeFilterCount}
              >
                Limpiar filtros
              </Button>
            </div>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        {isError ? (
          <ErrorState
            message={
              error instanceof Error ? error.message : "No se pudieron cargar los movimientos"
            }
            onRetry={refetch}
          />
        ) : isLoading ? (
          <LoadingBlock />
        ) : !data?.items.length ? (
          <EmptyState
            icon={Inbox}
            title={activeFilterCount ? "Sin resultados" : "Aún no hay movimientos"}
            message={
              activeFilterCount
                ? "Prueba con otros filtros o límpialos para ver todo."
                : "Registra tu primer ingreso o gasto."
            }
            action={
              activeFilterCount ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  Registrar movimiento
                </Button>
              )
            }
          />
        ) : (
          <>
            {/* La tabla desborda en su propio contenedor, no en la página. */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Concepto
                    </th>
                    <th className="px-3 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Categoría
                    </th>
                    <th className="px-3 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Cuenta
                    </th>
                    <th className="px-3 py-3 text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Fecha
                    </th>
                    <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wide text-ink-secondary">
                      Monto
                    </th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className={cn("divide-y divide-line", isFetching && "opacity-60")}>
                  {data.items.map((item) => {
                    const Icon = iconFor(item.category_icon);
                    const isTransfer = item.type === "transfer";

                    return (
                      <tr key={item.id} className="group transition-colors hover:bg-surface-2">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                              style={{
                                backgroundColor: `${item.category_color ?? "#898781"}1a`,
                                color: item.category_color ?? "var(--ink-muted)",
                              }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-ink">
                                {item.description ||
                                  (isTransfer ? "Transferencia" : item.category_name) ||
                                  "Movimiento"}
                              </span>
                              {item.recurring_transaction_id ? (
                                <span className="text-xs text-ink-muted">Recurrente</span>
                              ) : null}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-ink-secondary">
                          {isTransfer ? (
                            <Badge tone="neutral">Transferencia</Badge>
                          ) : (
                            (item.category_name ?? "—")
                          )}
                        </td>

                        <td className="px-3 py-3 text-ink-secondary">
                          {isTransfer
                            ? `${item.account_name} → ${item.to_account_name}`
                            : item.account_name}
                        </td>

                        <td className="px-3 py-3 tabular whitespace-nowrap text-ink-secondary">
                          {formatDate(item.transaction_date)}
                        </td>

                        <td className="px-3 py-3 text-right">
                          <Amount value={item.amount} type={item.type} currency={currency} />
                        </td>

                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Editar movimiento"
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
                              aria-label="Eliminar movimiento"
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

            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
              <p className="tabular text-xs text-ink-secondary">
                {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} de {total}
              </p>

              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Página anterior"
                  disabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="tabular px-2 text-xs text-ink-secondary">
                  {page + 1} / {pageCount}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Página siguiente"
                  disabled={page + 1 >= pageCount}
                  onClick={() => setPage((current) => current + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <TransactionForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        transaction={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar movimiento"
        message={`Se eliminará «${
          deleting?.description || deleting?.category_name || "el movimiento"
        }» y el saldo de la cuenta se recalculará. Esta acción no se puede deshacer.`}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}
