/** Tipos que refleja la API (app/schemas). */

export type AccountType =
  | "cash"
  | "bank"
  | "savings"
  | "credit_card"
  | "investment"
  | "other";

export type CategoryType = "income" | "expense";

export type TransactionType = "income" | "expense" | "transfer";

export type Frequency = "daily" | "weekly" | "monthly" | "yearly";

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface DeleteResult {
  id: number;
  deleted: boolean;
  message: string;
}

export interface User {
  id: number;
  email: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  currency: string;
  timezone: string;
  is_active: boolean | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface Account {
  id: number;
  user_id: number;
  name: string;
  type: string;
  initial_balance: string;
  currency: string;
  color: string | null;
  icon: string | null;
  is_archived: boolean;
  created_at: string | null;
  updated_at: string | null;
  balance: string;
  transaction_count: number;
}

export interface Category {
  id: number;
  user_id: number;
  name: string;
  type: string;
  icon: string | null;
  color: string | null;
  parent_id: number | null;
  is_archived: boolean;
  created_at: string | null;
  transaction_count: number;
  total_amount: string;
}

export interface Transaction {
  id: number;
  user_id: number;
  account_id: number;
  to_account_id: number | null;
  category_id: number | null;
  recurring_transaction_id: number | null;
  type: string;
  amount: string;
  description: string | null;
  notes: string | null;
  transaction_date: string;
  created_at: string | null;
  updated_at: string | null;
  account_name: string | null;
  to_account_name: string | null;
  category_name: string | null;
  category_color: string | null;
  category_icon: string | null;
}

export interface Budget {
  id: number;
  user_id: number;
  category_id: number;
  month: number;
  year: number;
  amount: string;
  created_at: string | null;
  updated_at: string | null;
  category_name: string | null;
  category_color: string | null;
  category_icon: string | null;
  spent: string;
  remaining: string;
  progress: number;
}

export interface Goal {
  id: number;
  user_id: number;
  name: string;
  target_amount: string;
  current_amount: string;
  target_date: string | null;
  icon: string | null;
  color: string | null;
  is_archived: boolean;
  created_at: string | null;
  updated_at: string | null;
  progress: number;
  remaining: string;
  is_completed: boolean;
  days_left: number | null;
}

export interface RecurringTransaction {
  id: number;
  user_id: number;
  name: string;
  account_id: number;
  category_id: number | null;
  amount: string;
  type: string;
  frequency: string;
  interval: number;
  start_date: string;
  end_date: string | null;
  next_run_date: string;
  last_run_date: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
  account_name: string | null;
  category_name: string | null;
  category_color: string | null;
  category_icon: string | null;
  is_due: boolean;
}

export interface RecurringRunResult {
  generated: number;
  transaction_ids: number[];
  message: string;
}

export interface Summary {
  income: string;
  expense: string;
  net: string;
  savings_rate: number;
  transaction_count: number;
  net_worth: string;
  accounts_count: number;
  previous_income: string;
  previous_expense: string;
  income_change: number | null;
  expense_change: number | null;
  period_start: string | null;
  period_end: string | null;
  currency: string;
}

export interface CategoryBreakdownItem {
  category_id: number | null;
  category_name: string;
  color: string | null;
  icon: string | null;
  total: string;
  transaction_count: number;
  percentage: number;
}

export interface CashflowPoint {
  period: string;
  label: string;
  income: string;
  expense: string;
  net: string;
}

export interface AccountBalancePoint {
  account_id: number;
  name: string;
  type: string;
  color: string | null;
  icon: string | null;
  balance: string;
  currency: string;
}

export interface BudgetStatusItem {
  budget_id: number;
  category_id: number;
  category_name: string;
  color: string | null;
  icon: string | null;
  amount: string;
  spent: string;
  remaining: string;
  progress: number;
  is_over: boolean;
}

export interface UpcomingRecurring {
  id: number;
  name: string;
  amount: number;
  type: string;
  frequency: string;
  next_run_date: string | null;
  account_name: string | null;
  category_name: string | null;
  category_color: string | null;
  is_due: boolean;
}

export interface RecentTransaction {
  id: number;
  amount: number;
  type: string;
  description: string | null;
  transaction_date: string | null;
  account_name: string | null;
  to_account_name: string | null;
  category_name: string | null;
  category_color: string | null;
  category_icon: string | null;
}

export interface Dashboard {
  summary: Summary;
  accounts: AccountBalancePoint[];
  expense_by_category: CategoryBreakdownItem[];
  income_by_category: CategoryBreakdownItem[];
  cashflow: CashflowPoint[];
  budgets: BudgetStatusItem[];
  upcoming_recurring: UpcomingRecurring[];
  recent_transactions: RecentTransaction[];
}

export interface TransactionFilters {
  account_id?: number;
  category_id?: number;
  type?: TransactionType;
  date_from?: string;
  date_to?: string;
  min_amount?: string;
  max_amount?: string;
  search?: string;
  order_by?: "date_desc" | "date_asc" | "amount_desc" | "amount_asc";
  limit?: number;
  offset?: number;
}
