from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.enums import CategoryType
from app.core.errors import bad_request, conflict, get_owned_or_404
from app.db.database import get_db
from app.models.budgets import Budget
from app.models.categories import Category
from app.models.recurring_transactions import RecurringTransaction
from app.models.transactions import Transaction
from app.models.users import User
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate
from app.schemas.common import DeleteResult

router = APIRouter(prefix="/api/categories", tags=["Categorías"])


def _usage(db: Session, user_id: int) -> dict[int, dict]:
    rows = (
        db.query(
            Transaction.category_id.label("category_id"),
            func.count(Transaction.id).label("count"),
            func.coalesce(func.sum(Transaction.amount), 0).label("total"),
        )
        .filter(
            Transaction.user_id == user_id,
            Transaction.category_id.isnot(None),
        )
        .group_by(Transaction.category_id)
        .all()
    )
    return {
        row.category_id: {"count": row.count, "total": Decimal(row.total or 0)}
        for row in rows
    }


def _to_response(category: Category, usage: dict | None) -> CategoryResponse:
    data = CategoryResponse.model_validate(category)
    data.transaction_count = (usage or {}).get("count", 0)
    data.total_amount = (usage or {}).get("total", Decimal("0"))
    return data


def _validate_parent(
    db: Session, user_id: int, parent_id: int | None, category_id: int | None, type_: str
) -> None:
    if parent_id is None:
        return
    if parent_id == category_id:
        raise bad_request("Una categoría no puede ser su propia padre")

    parent = get_owned_or_404(db, Category, parent_id, user_id, "Categoría padre")
    if parent.type != type_:
        raise bad_request("La categoría padre debe ser del mismo tipo")
    if parent.parent_id is not None:
        raise bad_request("Sólo se admite un nivel de subcategorías")


@router.get("", response_model=list[CategoryResponse])
def list_categories(
    type: CategoryType | None = Query(default=None),
    include_archived: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Category).filter(Category.user_id == current_user.id)

    if type is not None:
        query = query.filter(Category.type == type.value)
    if not include_archived:
        query = query.filter(Category.is_archived.is_(False))

    categories = query.order_by(Category.type, Category.name).all()
    usage = _usage(db, current_user.id)
    return [_to_response(category, usage.get(category.id)) for category in categories]


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    duplicated = (
        db.query(Category)
        .filter(
            Category.user_id == current_user.id,
            Category.name == payload.name,
            Category.type == payload.type.value,
        )
        .first()
    )
    if duplicated:
        raise conflict(f"Ya existe la categoría «{payload.name}»")

    _validate_parent(db, current_user.id, payload.parent_id, None, payload.type.value)

    category = Category(
        user_id=current_user.id,
        **payload.model_dump(exclude={"type"}),
        type=payload.type.value,
    )
    db.add(category)
    db.commit()
    db.refresh(category)

    return _to_response(category, None)


@router.post(
    "/seed-defaults",
    response_model=list[CategoryResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Crear el set de categorías por defecto",
)
def seed_defaults(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Crea las categorías base que falten. Es idempotente."""
    from app.services.seed import seed_default_categories

    created = seed_default_categories(db, current_user.id)
    return [_to_response(category, None) for category in created]


@router.get("/{category_id}", response_model=CategoryResponse)
def get_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    category = get_owned_or_404(db, Category, category_id, current_user.id, "Categoría")
    usage = _usage(db, current_user.id)
    return _to_response(category, usage.get(category.id))


@router.patch("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    category = get_owned_or_404(db, Category, category_id, current_user.id, "Categoría")
    data = payload.model_dump(exclude_unset=True)

    if data.get("type") is not None:
        data["type"] = data["type"].value

    new_type = data.get("type", category.type)

    if "parent_id" in data:
        _validate_parent(db, current_user.id, data["parent_id"], category_id, new_type)

    if "name" in data or "type" in data:
        duplicated = (
            db.query(Category)
            .filter(
                Category.user_id == current_user.id,
                Category.name == data.get("name", category.name),
                Category.type == new_type,
                Category.id != category_id,
            )
            .first()
        )
        if duplicated:
            raise conflict("Ya existe otra categoría con ese nombre y tipo")

    for field, value in data.items():
        setattr(category, field, value)

    db.commit()
    db.refresh(category)

    usage = _usage(db, current_user.id)
    return _to_response(category, usage.get(category.id))


@router.delete("/{category_id}", response_model=DeleteResult)
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina la categoría si no está en uso; si lo está, sugiere archivarla."""
    category = get_owned_or_404(db, Category, category_id, current_user.id, "Categoría")

    used = (
        db.query(Transaction)
        .filter(Transaction.category_id == category_id)
        .count()
    )
    if used:
        raise conflict(
            f"La categoría tiene {used} movimiento(s) asociados. "
            "Archívala en lugar de eliminarla para no perder el histórico."
        )

    children = (
        db.query(Category).filter(Category.parent_id == category_id).count()
    )
    if children:
        raise conflict("La categoría tiene subcategorías. Elimínalas primero.")

    db.query(Budget).filter(Budget.category_id == category_id).delete(
        synchronize_session=False
    )
    # Las recurrentes pierden la referencia y se pausan: sin categoría no
    # pueden generar movimientos válidos.
    db.query(RecurringTransaction).filter(
        RecurringTransaction.category_id == category_id
    ).update({"is_active": False, "category_id": None}, synchronize_session=False)

    db.delete(category)
    db.commit()

    return DeleteResult(id=category_id, message="Categoría eliminada")
