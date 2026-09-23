from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.core.enums import TransactionType
from app.core.errors import bad_request, get_owned_or_404, not_found
from app.db.database import get_db
from app.models.accounts import Account
from app.models.categories import Category
from app.models.transactions import Transaction
from app.models.users import User
from app.schemas.common import DeleteResult, Page
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate,
)

router = APIRouter(prefix="/api/transactions", tags=["Movimientos"])


def _to_response(transaction: Transaction) -> TransactionResponse:
    data = TransactionResponse.model_validate(transaction)
    data.account_name = transaction.account.name if transaction.account else None
    data.to_account_name = (
        transaction.to_account.name if transaction.to_account else None
    )
    if transaction.category:
        data.category_name = transaction.category.name
        data.category_color = transaction.category.color
        data.category_icon = transaction.category.icon
    return data


def _base_query(db: Session, user_id: int):
    return (
        db.query(Transaction)
        .options(
            joinedload(Transaction.account),
            joinedload(Transaction.to_account),
            joinedload(Transaction.category),
        )
        .filter(Transaction.user_id == user_id)
    )


def _validate_refs(
    db: Session,
    user_id: int,
    account_id: int,
    to_account_id: int | None,
    category_id: int | None,
    type_: TransactionType,
) -> None:
    get_owned_or_404(db, Account, account_id, user_id, "Cuenta")

    if to_account_id is not None:
        get_owned_or_404(db, Account, to_account_id, user_id, "Cuenta destino")

    if category_id is not None:
        category = get_owned_or_404(db, Category, category_id, user_id, "Categoría")
        if type_ != TransactionType.transfer and category.type != type_.value:
            raise bad_request(
                f"La categoría «{category.name}» es de tipo {category.type} "
                f"y el movimiento es de tipo {type_.value}"
            )


@router.get("", response_model=Page[TransactionResponse])
def list_transactions(
    account_id: int | None = Query(default=None),
    category_id: int | None = Query(default=None),
    type: TransactionType | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    min_amount: Decimal | None = Query(default=None),
    max_amount: Decimal | None = Query(default=None),
    search: str | None = Query(default=None, description="Busca en descripción y notas"),
    order_by: str = Query(default="date_desc", pattern="^(date_desc|date_asc|amount_desc|amount_asc)$"),
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _base_query(db, current_user.id)

    if account_id is not None:
        query = query.filter(
            or_(
                Transaction.account_id == account_id,
                Transaction.to_account_id == account_id,
            )
        )
    if category_id is not None:
        query = query.filter(Transaction.category_id == category_id)
    if type is not None:
        query = query.filter(Transaction.type == type.value)
    if date_from is not None:
        query = query.filter(Transaction.transaction_date >= date_from)
    if date_to is not None:
        query = query.filter(Transaction.transaction_date <= date_to)
    if min_amount is not None:
        query = query.filter(Transaction.amount >= min_amount)
    if max_amount is not None:
        query = query.filter(Transaction.amount <= max_amount)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Transaction.description.ilike(pattern),
                Transaction.notes.ilike(pattern),
            )
        )

    total = query.order_by(None).count()

    ordering = {
        "date_desc": (Transaction.transaction_date.desc(), Transaction.id.desc()),
        "date_asc": (Transaction.transaction_date.asc(), Transaction.id.asc()),
        "amount_desc": (Transaction.amount.desc(), Transaction.id.desc()),
        "amount_asc": (Transaction.amount.asc(), Transaction.id.asc()),
    }[order_by]

    items = query.order_by(*ordering).offset(offset).limit(limit).all()

    return Page(
        items=[_to_response(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _validate_refs(
        db,
        current_user.id,
        payload.account_id,
        payload.to_account_id,
        payload.category_id,
        payload.type,
    )

    transaction = Transaction(
        user_id=current_user.id,
        **payload.model_dump(exclude={"type"}),
        type=payload.type.value,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    return _to_response(transaction)


@router.get("/{transaction_id}", response_model=TransactionResponse)
def get_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = (
        _base_query(db, current_user.id)
        .filter(Transaction.id == transaction_id)
        .first()
    )
    if transaction is None:
        raise not_found("Movimiento", transaction_id)
    return _to_response(transaction)


@router.patch("/{transaction_id}", response_model=TransactionResponse)
def update_transaction(
    transaction_id: int,
    payload: TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = get_owned_or_404(
        db, Transaction, transaction_id, current_user.id, "Movimiento"
    )
    data = payload.model_dump(exclude_unset=True)

    new_type = data.get("type") or TransactionType(transaction.type)
    account_id = data.get("account_id", transaction.account_id)
    to_account_id = data.get("to_account_id", transaction.to_account_id)
    category_id = data.get("category_id", transaction.category_id)

    # La forma del movimiento se revalida completa: cambiar sólo el tipo
    # puede dejar una transferencia sin destino o un gasto sin categoría.
    if new_type == TransactionType.transfer:
        if to_account_id is None:
            raise bad_request("Una transferencia necesita cuenta destino")
        if to_account_id == account_id:
            raise bad_request("La cuenta origen y destino deben ser distintas")
        category_id = None
    else:
        if category_id is None:
            raise bad_request("Los ingresos y gastos necesitan categoría")
        to_account_id = None

    _validate_refs(db, current_user.id, account_id, to_account_id, category_id, new_type)

    data["type"] = new_type.value
    data["account_id"] = account_id
    data["to_account_id"] = to_account_id
    data["category_id"] = category_id

    for field, value in data.items():
        setattr(transaction, field, value)

    db.commit()
    db.refresh(transaction)

    return _to_response(transaction)


@router.delete("/{transaction_id}", response_model=DeleteResult)
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = get_owned_or_404(
        db, Transaction, transaction_id, current_user.id, "Movimiento"
    )
    db.delete(transaction)
    db.commit()
    return DeleteResult(id=transaction_id, message="Movimiento eliminado")
