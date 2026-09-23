from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.core.enums import TransactionType
from app.db.database import get_db
from app.models.accounts import Account
from app.models.budgets import Budget
from app.models.categories import Category
from app.models.recurring_transactions import RecurringTransaction
from app.models.transactions import Transaction
from app.models.users import User
from app.routers.budgets import month_bounds, spent_by_category
from app.schemas.analytics import (
    AccountBalancePoint,
    BudgetStatusItem,
    CashflowPoint,
    CategoryBreakdownItem,
    DashboardResponse,
    Summary,
)
from app.services.balances import balances_for

router = APIRouter(prefix="/api/analytics", tags=["Analítica"])

ZERO = Decimal("0")

MONTH_LABELS = [
    "ene", "feb", "mar", "abr", "may", "jun",
    "jul", "ago", "sep", "oct", "nov", "dic",
]


def _shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    total = year * 12 + (month - 1) + delta
    return total // 12, total % 12 + 1


def _totals(db: Session, user_id: int, start: datetime, end: datetime) -> dict:
    rows = (
        db.query(
            Transaction.type.label("type"),
            func.coalesce(func.sum(Transaction.amount), 0).label("total"),
            func.count(Transaction.id).label("count"),
        )
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= start,
            Transaction.transaction_date <= end,
        )
        .group_by(Transaction.type)
        .all()
    )

    result = {"income": ZERO, "expense": ZERO, "count": 0}
    for row in rows:
        result["count"] += row.count
        if row.type == TransactionType.income.value:
            result["income"] = Decimal(row.total or 0)
        elif row.type == TransactionType.expense.value:
            result["expense"] = Decimal(row.total or 0)
    return result


def _pct_change(current: Decimal, previous: Decimal) -> float | None:
    if previous == 0:
        return None
    return float((current - previous) / previous * 100)


def build_summary(db: Session, user: User, year: int, month: int) -> Summary:
    start, end = month_bounds(year, month)
    prev_year, prev_month = _shift_month(year, month, -1)
    prev_start, prev_end = month_bounds(prev_year, prev_month)

    current = _totals(db, user.id, start, end)
    previous = _totals(db, user.id, prev_start, prev_end)

    balances = balances_for(db, user.id)
    visible = {
        row.id
        for row in db.query(Account.id)
        .filter(Account.user_id == user.id, Account.is_archived.is_(False))
        .all()
    }
    total_worth = sum(
        (data["balance"] for account_id, data in balances.items() if account_id in visible),
        ZERO,
    )

    net = current["income"] - current["expense"]

    return Summary(
        income=current["income"],
        expense=current["expense"],
        net=net,
        savings_rate=float(net / current["income"] * 100) if current["income"] > 0 else 0.0,
        transaction_count=current["count"],
        net_worth=total_worth,
        accounts_count=len(visible),
        previous_income=previous["income"],
        previous_expense=previous["expense"],
        income_change=_pct_change(current["income"], previous["income"]),
        expense_change=_pct_change(current["expense"], previous["expense"]),
        period_start=start,
        period_end=end,
        currency=user.currency or "COP",
    )


def build_breakdown(
    db: Session, user_id: int, start: datetime, end: datetime, type_: TransactionType
) -> list[CategoryBreakdownItem]:
    rows = (
        db.query(
            Category.id.label("category_id"),
            Category.name.label("name"),
            Category.color.label("color"),
            Category.icon.label("icon"),
            func.coalesce(func.sum(Transaction.amount), 0).label("total"),
            func.count(Transaction.id).label("count"),
        )
        .join(Category, Category.id == Transaction.category_id)
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == type_.value,
            Transaction.transaction_date >= start,
            Transaction.transaction_date <= end,
        )
        .group_by(Category.id, Category.name, Category.color, Category.icon)
        .order_by(func.sum(Transaction.amount).desc())
        .all()
    )

    total = sum((Decimal(row.total or 0) for row in rows), ZERO)

    return [
        CategoryBreakdownItem(
            category_id=row.category_id,
            category_name=row.name,
            color=row.color,
            icon=row.icon,
            total=Decimal(row.total or 0),
            transaction_count=row.count,
            percentage=float(Decimal(row.total or 0) / total * 100) if total > 0 else 0.0,
        )
        for row in rows
    ]


def build_cashflow(
    db: Session, user_id: int, months: int, until_year: int, until_month: int
) -> list[CashflowPoint]:
    first_year, first_month = _shift_month(until_year, until_month, -(months - 1))
    start, _ = month_bounds(first_year, first_month)
    _, end = month_bounds(until_year, until_month)

    bucket = func.date_trunc("month", Transaction.transaction_date)

    rows = (
        db.query(
            bucket.label("bucket"),
            Transaction.type.label("type"),
            func.coalesce(func.sum(Transaction.amount), 0).label("total"),
        )
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= start,
            Transaction.transaction_date <= end,
            Transaction.type.in_(
                [TransactionType.income.value, TransactionType.expense.value]
            ),
        )
        .group_by(bucket, Transaction.type)
        .all()
    )

    grouped: dict[str, dict[str, Decimal]] = {}
    for row in rows:
        key = f"{row.bucket.year:04d}-{row.bucket.month:02d}"
        entry = grouped.setdefault(key, {"income": ZERO, "expense": ZERO})
        entry[row.type] = Decimal(row.total or 0)

    # Se recorre el rango completo para que los meses sin movimientos
    # aparezcan en cero y la línea no tenga huecos.
    points: list[CashflowPoint] = []
    for offset in range(months):
        year, month = _shift_month(first_year, first_month, offset)
        key = f"{year:04d}-{month:02d}"
        values = grouped.get(key, {"income": ZERO, "expense": ZERO})
        income = values.get("income", ZERO)
        expense = values.get("expense", ZERO)
        points.append(
            CashflowPoint(
                period=key,
                label=f"{MONTH_LABELS[month - 1]} {str(year)[2:]}",
                income=income,
                expense=expense,
                net=income - expense,
            )
        )

    return points


def build_budget_status(
    db: Session, user_id: int, year: int, month: int
) -> list[BudgetStatusItem]:
    budgets = (
        db.query(Budget)
        .options(joinedload(Budget.category))
        .filter(Budget.user_id == user_id, Budget.year == year, Budget.month == month)
        .all()
    )
    spent = spent_by_category(db, user_id, year, month)

    items: list[BudgetStatusItem] = []
    for budget in budgets:
        amount = Decimal(budget.amount or 0)
        used = spent.get(budget.category_id, ZERO)
        items.append(
            BudgetStatusItem(
                budget_id=budget.id,
                category_id=budget.category_id,
                category_name=budget.category.name if budget.category else "—",
                color=budget.category.color if budget.category else None,
                icon=budget.category.icon if budget.category else None,
                amount=amount,
                spent=used,
                remaining=amount - used,
                progress=float(used / amount * 100) if amount > 0 else 0.0,
                is_over=used > amount,
            )
        )

    items.sort(key=lambda item: item.progress, reverse=True)
    return items


@router.get("/summary", response_model=Summary)
def summary(
    year: int | None = Query(default=None, ge=1970, le=2200),
    month: int | None = Query(default=None, ge=1, le=12),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    return build_summary(db, current_user, year or now.year, month or now.month)


@router.get("/by-category", response_model=list[CategoryBreakdownItem])
def by_category(
    type: TransactionType = Query(default=TransactionType.expense),
    year: int | None = Query(default=None, ge=1970, le=2200),
    month: int | None = Query(default=None, ge=1, le=12),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    start, end = month_bounds(year or now.year, month or now.month)
    return build_breakdown(db, current_user.id, start, end, type)


@router.get("/cashflow", response_model=list[CashflowPoint])
def cashflow(
    months: int = Query(default=12, ge=1, le=36),
    year: int | None = Query(default=None, ge=1970, le=2200),
    month: int | None = Query(default=None, ge=1, le=12),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    return build_cashflow(db, current_user.id, months, year or now.year, month or now.month)


@router.get("/dashboard", response_model=DashboardResponse)
def dashboard(
    year: int | None = Query(default=None, ge=1970, le=2200),
    month: int | None = Query(default=None, ge=1, le=12),
    months: int = Query(default=6, ge=1, le=36, description="Meses del flujo de caja"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Todo lo que pinta el dashboard, en una sola petición."""
    now = datetime.now(timezone.utc)
    year = year or now.year
    month = month or now.month
    start, end = month_bounds(year, month)

    balances = balances_for(db, current_user.id)
    accounts = (
        db.query(Account)
        .filter(Account.user_id == current_user.id, Account.is_archived.is_(False))
        .order_by(Account.name)
        .all()
    )

    recent = (
        db.query(Transaction)
        .options(
            joinedload(Transaction.account),
            joinedload(Transaction.category),
            joinedload(Transaction.to_account),
        )
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .limit(8)
        .all()
    )

    upcoming = (
        db.query(RecurringTransaction)
        .options(
            joinedload(RecurringTransaction.account),
            joinedload(RecurringTransaction.category),
        )
        .filter(
            RecurringTransaction.user_id == current_user.id,
            RecurringTransaction.is_active.is_(True),
        )
        .order_by(RecurringTransaction.next_run_date)
        .limit(5)
        .all()
    )

    return DashboardResponse(
        summary=build_summary(db, current_user, year, month),
        accounts=[
            AccountBalancePoint(
                account_id=account.id,
                name=account.name,
                type=account.type,
                color=account.color,
                icon=account.icon,
                balance=balances.get(account.id, {}).get("balance", ZERO),
                currency=account.currency,
            )
            for account in accounts
        ],
        expense_by_category=build_breakdown(
            db, current_user.id, start, end, TransactionType.expense
        ),
        income_by_category=build_breakdown(
            db, current_user.id, start, end, TransactionType.income
        ),
        cashflow=build_cashflow(db, current_user.id, months, year, month),
        budgets=build_budget_status(db, current_user.id, year, month),
        upcoming_recurring=[
            {
                "id": item.id,
                "name": item.name,
                "amount": float(item.amount or 0),
                "type": item.type,
                "frequency": item.frequency,
                "next_run_date": item.next_run_date.isoformat() if item.next_run_date else None,
                "account_name": item.account.name if item.account else None,
                "category_name": item.category.name if item.category else None,
                "category_color": item.category.color if item.category else None,
                "is_due": bool(
                    item.next_run_date
                    and (
                        item.next_run_date
                        if item.next_run_date.tzinfo
                        else item.next_run_date.replace(tzinfo=timezone.utc)
                    )
                    <= now
                ),
            }
            for item in upcoming
        ],
        recent_transactions=[
            {
                "id": item.id,
                "amount": float(item.amount or 0),
                "type": item.type,
                "description": item.description,
                "transaction_date": item.transaction_date.isoformat()
                if item.transaction_date
                else None,
                "account_name": item.account.name if item.account else None,
                "to_account_name": item.to_account.name if item.to_account else None,
                "category_name": item.category.name if item.category else None,
                "category_color": item.category.color if item.category else None,
                "category_icon": item.category.icon if item.category else None,
            }
            for item in recent
        ],
    )
