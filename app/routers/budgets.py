from calendar import monthrange
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.core.enums import CategoryType, TransactionType
from app.core.errors import bad_request, conflict, get_owned_or_404
from app.db.database import get_db
from app.models.budgets import Budget
from app.models.categories import Category
from app.models.transactions import Transaction
from app.models.users import User
from app.schemas.budget import BudgetCreate, BudgetResponse, BudgetUpdate
from app.schemas.common import DeleteResult

router = APIRouter(prefix="/api/budgets", tags=["Presupuestos"])


def month_bounds(year: int, month: int) -> tuple[datetime, datetime]:
    """Primer y último instante del mes, en UTC."""
    start = datetime(year, month, 1, tzinfo=timezone.utc)
    last_day = monthrange(year, month)[1]
    end = datetime(year, month, last_day, 23, 59, 59, 999999, tzinfo=timezone.utc)
    return start, end


def spent_by_category(
    db: Session, user_id: int, year: int, month: int
) -> dict[int, Decimal]:
    start, end = month_bounds(year, month)
    rows = (
        db.query(
            Transaction.category_id.label("category_id"),
            func.coalesce(func.sum(Transaction.amount), 0).label("total"),
        )
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == TransactionType.expense.value,
            Transaction.transaction_date >= start,
            Transaction.transaction_date <= end,
            Transaction.category_id.isnot(None),
        )
        .group_by(Transaction.category_id)
        .all()
    )
    return {row.category_id: Decimal(row.total or 0) for row in rows}


def _to_response(budget: Budget, spent: Decimal) -> BudgetResponse:
    data = BudgetResponse.model_validate(budget)
    amount = Decimal(budget.amount or 0)

    data.spent = spent
    data.remaining = amount - spent
    data.progress = float(spent / amount * 100) if amount > 0 else 0.0

    if budget.category:
        data.category_name = budget.category.name
        data.category_color = budget.category.color
        data.category_icon = budget.category.icon

    return data


def _check_category(db: Session, user_id: int, category_id: int) -> Category:
    category = get_owned_or_404(db, Category, category_id, user_id, "Categoría")
    if category.type != CategoryType.expense.value:
        raise bad_request("Sólo se presupuestan categorías de gasto")
    return category


@router.get("", response_model=list[BudgetResponse])
def list_budgets(
    year: int | None = Query(default=None, ge=1970, le=2200),
    month: int | None = Query(default=None, ge=1, le=12),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Presupuestos del periodo indicado (por defecto, el mes actual)."""
    now = datetime.now(timezone.utc)
    year = year or now.year
    month = month or now.month

    budgets = (
        db.query(Budget)
        .options(joinedload(Budget.category))
        .filter(
            Budget.user_id == current_user.id,
            Budget.year == year,
            Budget.month == month,
        )
        .order_by(Budget.id)
        .all()
    )

    spent = spent_by_category(db, current_user.id, year, month)
    return [_to_response(budget, spent.get(budget.category_id, Decimal("0"))) for budget in budgets]


@router.post("", response_model=BudgetResponse, status_code=status.HTTP_201_CREATED)
def create_budget(
    payload: BudgetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _check_category(db, current_user.id, payload.category_id)

    duplicated = (
        db.query(Budget)
        .filter(
            Budget.user_id == current_user.id,
            Budget.category_id == payload.category_id,
            Budget.year == payload.year,
            Budget.month == payload.month,
        )
        .first()
    )
    if duplicated:
        raise conflict("Ya hay un presupuesto para esa categoría en ese mes")

    budget = Budget(user_id=current_user.id, **payload.model_dump())
    db.add(budget)
    db.commit()
    db.refresh(budget)

    spent = spent_by_category(db, current_user.id, budget.year, budget.month)
    return _to_response(budget, spent.get(budget.category_id, Decimal("0")))


@router.post(
    "/copy",
    response_model=list[BudgetResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Copiar los presupuestos de un mes a otro",
)
def copy_budgets(
    from_year: int = Query(ge=1970, le=2200),
    from_month: int = Query(ge=1, le=12),
    to_year: int = Query(ge=1970, le=2200),
    to_month: int = Query(ge=1, le=12),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Duplica el periodo origen en el destino, saltando lo que ya exista."""
    if (from_year, from_month) == (to_year, to_month):
        raise bad_request("El periodo origen y destino son el mismo")

    source = (
        db.query(Budget)
        .filter(
            Budget.user_id == current_user.id,
            Budget.year == from_year,
            Budget.month == from_month,
        )
        .all()
    )
    if not source:
        raise bad_request("El periodo origen no tiene presupuestos")

    existing = {
        row.category_id
        for row in db.query(Budget.category_id)
        .filter(
            Budget.user_id == current_user.id,
            Budget.year == to_year,
            Budget.month == to_month,
        )
        .all()
    }

    created: list[Budget] = []
    for budget in source:
        if budget.category_id in existing:
            continue
        copy = Budget(
            user_id=current_user.id,
            category_id=budget.category_id,
            year=to_year,
            month=to_month,
            amount=budget.amount,
        )
        db.add(copy)
        created.append(copy)

    if created:
        db.commit()
        for budget in created:
            db.refresh(budget)

    spent = spent_by_category(db, current_user.id, to_year, to_month)
    return [_to_response(budget, spent.get(budget.category_id, Decimal("0"))) for budget in created]


@router.get("/{budget_id}", response_model=BudgetResponse)
def get_budget(
    budget_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    budget = get_owned_or_404(db, Budget, budget_id, current_user.id, "Presupuesto")
    spent = spent_by_category(db, current_user.id, budget.year, budget.month)
    return _to_response(budget, spent.get(budget.category_id, Decimal("0")))


@router.patch("/{budget_id}", response_model=BudgetResponse)
def update_budget(
    budget_id: int,
    payload: BudgetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    budget = get_owned_or_404(db, Budget, budget_id, current_user.id, "Presupuesto")
    data = payload.model_dump(exclude_unset=True)

    if "category_id" in data:
        _check_category(db, current_user.id, data["category_id"])

    target = (
        data.get("category_id", budget.category_id),
        data.get("year", budget.year),
        data.get("month", budget.month),
    )
    if target != (budget.category_id, budget.year, budget.month):
        duplicated = (
            db.query(Budget)
            .filter(
                Budget.user_id == current_user.id,
                Budget.category_id == target[0],
                Budget.year == target[1],
                Budget.month == target[2],
                Budget.id != budget_id,
            )
            .first()
        )
        if duplicated:
            raise conflict("Ya hay un presupuesto para esa categoría en ese mes")

    for field, value in data.items():
        setattr(budget, field, value)

    db.commit()
    db.refresh(budget)

    spent = spent_by_category(db, current_user.id, budget.year, budget.month)
    return _to_response(budget, spent.get(budget.category_id, Decimal("0")))


@router.delete("/{budget_id}", response_model=DeleteResult)
def delete_budget(
    budget_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    budget = get_owned_or_404(db, Budget, budget_id, current_user.id, "Presupuesto")
    db.delete(budget)
    db.commit()
    return DeleteResult(id=budget_id, message="Presupuesto eliminado")
