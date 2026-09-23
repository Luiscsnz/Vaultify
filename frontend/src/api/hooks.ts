import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { api } from "./client";
import type {
  Account,
  Budget,
  Category,
  CategoryBreakdownItem,
  CashflowPoint,
  Dashboard,
  DeleteResult,
  Goal,
  Page,
  RecurringRunResult,
  RecurringTransaction,
  Summary,
  Transaction,
  TransactionFilters,
  User,
} from "./types";

/** Claves de caché. Un cambio invalida por prefijo. */
export const keys = {
  me: ["me"] as const,
  accounts: (includeArchived = false) => ["accounts", { includeArchived }] as const,
  categories: (params: { type?: string; includeArchived?: boolean } = {}) =>
    ["categories", params] as const,
  transactions: (filters: TransactionFilters) => ["transactions", filters] as const,
  budgets: (period: { year: number; month: number }) => ["budgets", period] as const,
  goals: (includeArchived = false) => ["goals", { includeArchived }] as const,
  recurring: (isActive?: boolean) => ["recurring", { isActive }] as const,
  dashboard: (period: { year: number; month: number; months: number }) =>
    ["dashboard", period] as const,
  summary: (period: { year: number; month: number }) => ["summary", period] as const,
  byCategory: (params: { type: string; year: number; month: number }) =>
    ["by-category", params] as const,
  cashflow: (params: { months: number; year: number; month: number }) =>
    ["cashflow", params] as const,
};

/** Todo lo que puede quedar desactualizado cuando cambia el dinero. */
const MONEY_KEYS = [
  "accounts",
  "transactions",
  "budgets",
  "dashboard",
  "summary",
  "by-category",
  "cashflow",
  "recurring",
  "categories",
];

function useInvalidateMoney() {
  const client = useQueryClient();
  return () => {
    for (const key of MONEY_KEYS) {
      client.invalidateQueries({ queryKey: [key] });
    }
  };
}

type MutationExtras<TData, TVars> = Omit<
  UseMutationOptions<TData, Error, TVars>,
  "mutationFn"
>;

/* ------------------------------------------------------------------ usuario */

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api.get<User>("/api/users/me") });
}

export function useUpdateMe(extras?: MutationExtras<User, Partial<User>>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<User>) => api.patch<User>("/api/users/me", body),
    ...extras,
    onSuccess: (...args) => {
      client.setQueryData(keys.me, args[0]);
      client.invalidateQueries({ queryKey: ["dashboard"] });
      extras?.onSuccess?.(...args);
    },
  });
}

export function useUsers() {
  return useQuery({ queryKey: ["users"], queryFn: () => api.get<User[]>("/api/users") });
}

/* ------------------------------------------------------------------ cuentas */

export function useAccounts(includeArchived = false) {
  return useQuery({
    queryKey: keys.accounts(includeArchived),
    queryFn: () =>
      api.get<Account[]>("/api/accounts", { include_archived: includeArchived }),
  });
}

export function useCreateAccount(extras?: MutationExtras<Account, Record<string, unknown>>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<Account>("/api/accounts", body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useUpdateAccount(
  extras?: MutationExtras<Account, { id: number; body: Record<string, unknown> }>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) =>
      api.patch<Account>(`/api/accounts/${id}`, body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useDeleteAccount(
  extras?: MutationExtras<DeleteResult, { id: number; force?: boolean }>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, force }: { id: number; force?: boolean }) =>
      api.delete<DeleteResult>(`/api/accounts/${id}`, { force }),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

/* --------------------------------------------------------------- categorías */

export function useCategories(
  params: { type?: string; includeArchived?: boolean } = {},
) {
  return useQuery({
    queryKey: keys.categories(params),
    queryFn: () =>
      api.get<Category[]>("/api/categories", {
        type: params.type,
        include_archived: params.includeArchived,
      }),
  });
}

export function useCreateCategory(
  extras?: MutationExtras<Category, Record<string, unknown>>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post<Category>("/api/categories", body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useUpdateCategory(
  extras?: MutationExtras<Category, { id: number; body: Record<string, unknown> }>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) =>
      api.patch<Category>(`/api/categories/${id}`, body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useDeleteCategory(extras?: MutationExtras<DeleteResult, number>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: number) => api.delete<DeleteResult>(`/api/categories/${id}`),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useSeedCategories(extras?: MutationExtras<Category[], void>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: () => api.post<Category[]>("/api/categories/seed-defaults", {}),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

/* -------------------------------------------------------------- movimientos */

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: keys.transactions(filters),
    queryFn: () =>
      api.get<Page<Transaction>>("/api/transactions", { ...filters }),
    placeholderData: (previous) => previous,
  });
}

export function useCreateTransaction(
  extras?: MutationExtras<Transaction, Record<string, unknown>>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post<Transaction>("/api/transactions", body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useUpdateTransaction(
  extras?: MutationExtras<Transaction, { id: number; body: Record<string, unknown> }>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) =>
      api.patch<Transaction>(`/api/transactions/${id}`, body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useDeleteTransaction(extras?: MutationExtras<DeleteResult, number>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: number) => api.delete<DeleteResult>(`/api/transactions/${id}`),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

/* ------------------------------------------------------------ presupuestos */

export function useBudgets(period: { year: number; month: number }) {
  return useQuery({
    queryKey: keys.budgets(period),
    queryFn: () => api.get<Budget[]>("/api/budgets", period),
  });
}

export function useCreateBudget(extras?: MutationExtras<Budget, Record<string, unknown>>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<Budget>("/api/budgets", body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useUpdateBudget(
  extras?: MutationExtras<Budget, { id: number; body: Record<string, unknown> }>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) =>
      api.patch<Budget>(`/api/budgets/${id}`, body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useDeleteBudget(extras?: MutationExtras<DeleteResult, number>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: number) => api.delete<DeleteResult>(`/api/budgets/${id}`),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useCopyBudgets(
  extras?: MutationExtras<
    Budget[],
    { from_year: number; from_month: number; to_year: number; to_month: number }
  >,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (params: {
      from_year: number;
      from_month: number;
      to_year: number;
      to_month: number;
    }) => api.post<Budget[]>("/api/budgets/copy", {}, params),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

/* -------------------------------------------------------------------- metas */

export function useGoals(includeArchived = false) {
  return useQuery({
    queryKey: keys.goals(includeArchived),
    queryFn: () => api.get<Goal[]>("/api/goals", { include_archived: includeArchived }),
  });
}

export function useCreateGoal(extras?: MutationExtras<Goal, Record<string, unknown>>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<Goal>("/api/goals", body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useUpdateGoal(
  extras?: MutationExtras<Goal, { id: number; body: Record<string, unknown> }>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) =>
      api.patch<Goal>(`/api/goals/${id}`, body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useContributeGoal(
  extras?: MutationExtras<Goal, { id: number; amount: string }>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, amount }: { id: number; amount: string }) =>
      api.post<Goal>(`/api/goals/${id}/contribute`, { amount }),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useDeleteGoal(extras?: MutationExtras<DeleteResult, number>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: number) => api.delete<DeleteResult>(`/api/goals/${id}`),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

/* -------------------------------------------------------------- recurrentes */

export function useRecurring(isActive?: boolean) {
  return useQuery({
    queryKey: keys.recurring(isActive),
    queryFn: () =>
      api.get<RecurringTransaction[]>("/api/recurring", { is_active: isActive }),
  });
}

export function useCreateRecurring(
  extras?: MutationExtras<RecurringTransaction, Record<string, unknown>>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post<RecurringTransaction>("/api/recurring", body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useUpdateRecurring(
  extras?: MutationExtras<
    RecurringTransaction,
    { id: number; body: Record<string, unknown> }
  >,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) =>
      api.patch<RecurringTransaction>(`/api/recurring/${id}`, body),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useDeleteRecurring(extras?: MutationExtras<DeleteResult, number>) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: number) => api.delete<DeleteResult>(`/api/recurring/${id}`),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

export function useRunRecurring(
  extras?: MutationExtras<RecurringRunResult, { recurring_id?: number } | void>,
) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (vars: { recurring_id?: number } | void) =>
      api.post<RecurringRunResult>("/api/recurring/run", {}, {
        recurring_id: vars?.recurring_id,
      }),
    ...extras,
    onSuccess: (...args) => {
      invalidate();
      extras?.onSuccess?.(...args);
    },
  });
}

/* --------------------------------------------------------------- analítica */

export function useDashboard(period: { year: number; month: number; months?: number }) {
  const params = { year: period.year, month: period.month, months: period.months ?? 6 };
  return useQuery({
    queryKey: keys.dashboard(params),
    queryFn: () => api.get<Dashboard>("/api/analytics/dashboard", params),
  });
}

export function useSummary(period: { year: number; month: number }) {
  return useQuery({
    queryKey: keys.summary(period),
    queryFn: () => api.get<Summary>("/api/analytics/summary", period),
  });
}

export function useByCategory(params: { type: string; year: number; month: number }) {
  return useQuery({
    queryKey: keys.byCategory(params),
    queryFn: () => api.get<CategoryBreakdownItem[]>("/api/analytics/by-category", params),
  });
}

export function useCashflow(params: { months: number; year: number; month: number }) {
  return useQuery({
    queryKey: keys.cashflow(params),
    queryFn: () => api.get<CashflowPoint[]>("/api/analytics/cashflow", params),
  });
}
