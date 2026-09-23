import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChartPie,
  Inbox,
  PiggyBank,
  Play,
  Scale,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useDashboard, useMe, useRunRecurring } from "../api/hooks";
import { BudgetBars } from "../components/charts/BudgetBars";
import { CashflowChart } from "../components/charts/CashflowChart";
import { CategoryDonut } from "../components/charts/CategoryDonut";
import { Amount, Delta, NetAmount } from "../components/domain/Money";
import { PeriodPicker } from "../components/domain/PeriodPicker";
import { StatTile } from "../components/domain/StatTile";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { EmptyState, ErrorState } from "../components/ui/EmptyState";
import { Badge, ColorDot } from "../components/ui/Badge";
import { LoadingBlock, Skeleton } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { useTheme } from "../hooks/useTheme";
import { formatCurrency, formatDate, formatPercent, relativeDate } from "../lib/format";
import { iconFor } from "../lib/icons";
import { categoricalPalette } from "../lib/palette";
import { currentPeriod } from "../lib/utils";

export function DashboardPage() {
  const [period, setPeriod] = useState(currentPeriod);
  const { isDark } = useTheme();
  const toast = useToast();

  const { data: me } = useMe();
  const { data, isLoading, isError, error, refetch } = useDashboard({
    ...period,
    months: 6,
  });

  const runMutation = useRunRecurring({
    onSuccess: (result) => {
      if (result.generated > 0) toast.success(result.message);
      else toast.info(result.message);
    },
    onError: () => toast.error("No se pudieron generar los movimientos"),
  });

  const currency = data?.summary.currency ?? me?.currency ?? "COP";
  const palette = categoricalPalette(isDark);

  if (isError) {
    return (
      <Card>
        <ErrorState
          message={error instanceof Error ? error.message : "No se pudo cargar el resumen"}
          onRetry={refetch}
        />
      </Card>
    );
  }

  const summary = data?.summary;
  const dueCount = data?.upcoming_recurring.filter((item) => item.is_due).length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker value={period} onChange={setPeriod} />

        <div className="flex items-center gap-2">
          {dueCount > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              icon={<Play className="h-3.5 w-3.5" />}
              loading={runMutation.isPending}
              onClick={() => runMutation.mutate()}
            >
              Generar {dueCount} pendiente{dueCount === 1 ? "" : "s"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Cifras del periodo. Un número solo no necesita gráfico. */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading || !summary ? (
          <>
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-[124px]" />
            ))}
          </>
        ) : (
          <>
            <StatTile
              label="Patrimonio"
              value={formatCurrency(summary.net_worth, currency)}
              icon={Scale}
              accent={palette[0]}
              footer={
                <span className="text-xs text-ink-muted">
                  {summary.accounts_count} cuenta{summary.accounts_count === 1 ? "" : "s"}{" "}
                  activa{summary.accounts_count === 1 ? "" : "s"}
                </span>
              }
            />

            <StatTile
              label="Ingresos del mes"
              value={formatCurrency(summary.income, currency)}
              icon={ArrowUpRight}
              accent={palette[0]}
              footer={<Delta value={summary.income_change} />}
            />

            <StatTile
              label="Gastos del mes"
              value={formatCurrency(summary.expense, currency)}
              icon={ArrowDownRight}
              accent={palette[1]}
              footer={<Delta value={summary.expense_change} invert />}
            />

            <StatTile
              label="Balance del mes"
              value={<NetAmount value={summary.net} currency={currency} />}
              icon={PiggyBank}
              accent={palette[2]}
              footer={
                <span className="text-xs text-ink-muted">
                  Tasa de ahorro {formatPercent(summary.savings_rate, 0)} ·{" "}
                  {summary.transaction_count} movimiento
                  {summary.transaction_count === 1 ? "" : "s"}
                </span>
              }
            />
          </>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Flujo de caja"
            subtitle="Ingresos y gastos de los últimos 6 meses"
          />
          <CardBody>
            {isLoading ? (
              <LoadingBlock />
            ) : (
              <CashflowChart data={data?.cashflow ?? []} currency={currency} />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Gastos por categoría"
            subtitle="Reparto del mes seleccionado"
          />
          <CardBody>
            {isLoading ? (
              <LoadingBlock />
            ) : (
              <CategoryDonut
                data={data?.expense_by_category ?? []}
                currency={currency}
                height={200}
              />
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader
            title="Cuentas"
            subtitle="Saldo actual de cada una"
            action={
              <Link
                to="/cuentas"
                className="text-xs font-medium text-[var(--accent)] hover:underline"
              >
                Ver todas
              </Link>
            }
          />
          <CardBody className="p-0">
            {isLoading ? (
              <LoadingBlock />
            ) : !data?.accounts.length ? (
              <EmptyState
                icon={Wallet}
                title="Sin cuentas"
                message="Crea tu primera cuenta para empezar a registrar movimientos."
                action={
                  <Link to="/cuentas">
                    <Button size="sm">Crear cuenta</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {data.accounts.map((account) => {
                  const Icon = iconFor(account.icon);
                  return (
                    <li
                      key={account.account_id}
                      className="flex items-center gap-3 px-5 py-3"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: `${account.color ?? "#898781"}1a`,
                          color: account.color ?? "var(--ink-muted)",
                        }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">
                        {account.name}
                      </span>
                      <span className="tabular shrink-0 text-sm font-medium text-ink">
                        {formatCurrency(account.balance, account.currency)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Presupuestos"
            subtitle="Ejecución del mes"
            action={
              <Link
                to="/presupuestos"
                className="text-xs font-medium text-[var(--accent)] hover:underline"
              >
                Gestionar
              </Link>
            }
          />
          <CardBody>
            {isLoading ? (
              <LoadingBlock />
            ) : !data?.budgets.length ? (
              <EmptyState
                icon={ChartPie}
                title="Sin presupuestos"
                message="Define cuánto quieres gastar por categoría este mes."
                action={
                  <Link to="/presupuestos">
                    <Button size="sm">Crear presupuesto</Button>
                  </Link>
                }
              />
            ) : (
              <BudgetBars data={data.budgets} currency={currency} limit={5} />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Próximos movimientos fijos"
            subtitle="Lo que viene según tu programación"
            action={
              <Link
                to="/recurrentes"
                className="text-xs font-medium text-[var(--accent)] hover:underline"
              >
                Gestionar
              </Link>
            }
          />
          <CardBody className="p-0">
            {isLoading ? (
              <LoadingBlock />
            ) : !data?.upcoming_recurring.length ? (
              <EmptyState
                icon={CalendarClock}
                title="Nada programado"
                message="Programa tus gastos e ingresos fijos para no registrarlos a mano."
                action={
                  <Link to="/recurrentes">
                    <Button size="sm">Programar</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {data.upcoming_recurring.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-5 py-3">
                    <ColorDot color={item.category_color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{item.name}</span>
                      <span className="block text-xs text-ink-muted">
                        {item.is_due ? (
                          <Badge tone="warning">Pendiente</Badge>
                        ) : (
                          relativeDate(item.next_run_date)
                        )}
                      </span>
                    </span>
                    <Amount
                      value={item.amount}
                      type={item.type}
                      currency={currency}
                      className="shrink-0 text-sm"
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Últimos movimientos"
          action={
            <Link
              to="/movimientos"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Ver todos
            </Link>
          }
        />
        <CardBody className="p-0">
          {isLoading ? (
            <LoadingBlock />
          ) : !data?.recent_transactions.length ? (
            <EmptyState
              icon={Inbox}
              title="Aún no hay movimientos"
              message="Registra tu primer ingreso o gasto con el botón «Nuevo movimiento»."
            />
          ) : (
            <ul className="divide-y divide-line">
              {data.recent_transactions.map((item) => {
                const Icon = iconFor(item.category_icon);
                return (
                  <li key={item.id} className="flex items-center gap-3 px-5 py-3">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${item.category_color ?? "#898781"}1a`,
                        color: item.category_color ?? "var(--ink-muted)",
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">
                        {item.description ||
                          item.category_name ||
                          (item.type === "transfer" ? "Transferencia" : "Movimiento")}
                      </span>
                      <span className="block truncate text-xs text-ink-muted">
                        {item.type === "transfer"
                          ? `${item.account_name} → ${item.to_account_name}`
                          : `${item.category_name ?? "Sin categoría"} · ${item.account_name}`}
                      </span>
                    </span>

                    <span className="shrink-0 text-right">
                      <Amount
                        value={item.amount}
                        type={item.type}
                        currency={currency}
                        className="text-sm"
                      />
                      <span className="block text-xs text-ink-muted">
                        {formatDate(item.transaction_date)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
