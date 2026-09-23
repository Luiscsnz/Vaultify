from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class Summary(BaseModel):
    """Totales del periodo consultado."""

    income: Decimal = Decimal("0")
    expense: Decimal = Decimal("0")
    net: Decimal = Decimal("0")
    savings_rate: float = 0.0
    transaction_count: int = 0

    net_worth: Decimal = Decimal("0")
    accounts_count: int = 0

    # Mismo periodo del mes anterior, para las variaciones del dashboard.
    previous_income: Decimal = Decimal("0")
    previous_expense: Decimal = Decimal("0")
    income_change: float | None = None
    expense_change: float | None = None

    period_start: datetime | None = None
    period_end: datetime | None = None
    currency: str = "COP"


class CategoryBreakdownItem(BaseModel):
    category_id: int | None = None
    category_name: str = "Sin categoría"
    color: str | None = None
    icon: str | None = None
    total: Decimal = Decimal("0")
    transaction_count: int = 0
    percentage: float = 0.0


class CashflowPoint(BaseModel):
    period: str
    label: str
    income: Decimal = Decimal("0")
    expense: Decimal = Decimal("0")
    net: Decimal = Decimal("0")


class AccountBalancePoint(BaseModel):
    account_id: int
    name: str
    type: str
    color: str | None = None
    icon: str | None = None
    balance: Decimal = Decimal("0")
    currency: str = "COP"


class BudgetStatusItem(BaseModel):
    budget_id: int
    category_id: int
    category_name: str
    color: str | None = None
    icon: str | None = None
    amount: Decimal = Decimal("0")
    spent: Decimal = Decimal("0")
    remaining: Decimal = Decimal("0")
    progress: float = 0.0
    is_over: bool = False


class DashboardResponse(BaseModel):
    summary: Summary
    accounts: list[AccountBalancePoint]
    expense_by_category: list[CategoryBreakdownItem]
    income_by_category: list[CategoryBreakdownItem]
    cashflow: list[CashflowPoint]
    budgets: list[BudgetStatusItem]
    upcoming_recurring: list[dict]
    recent_transactions: list[dict]
