from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.core.enums import TransactionType
from app.core.errors import bad_request, get_owned_or_404
from app.db.database import get_db
from app.models.accounts import Account
from app.models.categories import Category
from app.models.recurring_transactions import RecurringTransaction
from app.models.transactions import Transaction
from app.models.users import User
from app.schemas.common import DeleteResult
from app.schemas.recurring import (
    RecurringCreate,
    RecurringResponse,
    RecurringRunResult,
    RecurringUpdate,
)
from app.services.recurrence import next_occurrence, occurrences_until

router = APIRouter(prefix="/api/recurring", tags=["Movimientos recurrentes"])


def _as_utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _to_response(item: RecurringTransaction) -> RecurringResponse:
    data = RecurringResponse.model_validate(item)
    data.account_name = item.account.name if item.account else None
    if item.category:
        data.category_name = item.category.name
        data.category_color = item.category.color
        data.category_icon = item.category.icon
    data.is_due = bool(
        item.is_active and _as_utc(item.next_run_date) <= datetime.now(timezone.utc)
    )
    return data


def _validate_refs(
    db: Session, user_id: int, account_id: int, category_id: int | None, type_: str
) -> None:
    get_owned_or_404(db, Account, account_id, user_id, "Cuenta")
    if category_id is not None:
        category = get_owned_or_404(db, Category, category_id, user_id, "Categoría")
        if category.type != type_:
            raise bad_request(
                f"La categoría «{category.name}» no corresponde a un movimiento de tipo {type_}"
            )


@router.get("", response_model=list[RecurringResponse])
def list_recurring(
    is_active: bool | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = (
        db.query(RecurringTransaction)
        .options(
            joinedload(RecurringTransaction.account),
            joinedload(RecurringTransaction.category),
        )
        .filter(RecurringTransaction.user_id == current_user.id)
    )
    if is_active is not None:
        query = query.filter(RecurringTransaction.is_active.is_(is_active))

    items = query.order_by(RecurringTransaction.next_run_date).all()
    return [_to_response(item) for item in items]


@router.post("", response_model=RecurringResponse, status_code=status.HTTP_201_CREATED)
def create_recurring(
    payload: RecurringCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _validate_refs(
        db, current_user.id, payload.account_id, payload.category_id, payload.type.value
    )

    item = RecurringTransaction(
        user_id=current_user.id,
        **payload.model_dump(exclude={"type", "frequency"}),
        type=payload.type.value,
        frequency=payload.frequency.value,
        next_run_date=payload.start_date,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _to_response(item)


@router.post(
    "/run",
    response_model=RecurringRunResult,
    summary="Generar los movimientos vencidos",
)
def run_due(
    until: datetime | None = Query(
        default=None, description="Fecha límite; por defecto, ahora"
    ),
    recurring_id: int | None = Query(
        default=None, description="Ejecutar sólo esta plantilla"
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Materializa en `transactions` cada ocurrencia pendiente.

    Es idempotente respecto al tiempo: cada plantilla avanza su
    `next_run_date`, así que volver a llamar no duplica movimientos.
    """
    limit_date = _as_utc(until or datetime.now(timezone.utc))

    query = db.query(RecurringTransaction).filter(
        RecurringTransaction.user_id == current_user.id,
        RecurringTransaction.is_active.is_(True),
        RecurringTransaction.next_run_date <= limit_date,
    )
    if recurring_id is not None:
        query = query.filter(RecurringTransaction.id == recurring_id)

    created_ids: list[int] = []

    for item in query.all():
        if item.category_id is None:
            continue

        pending = occurrences_until(
            start=_as_utc(item.next_run_date),
            until=limit_date,
            frequency=item.frequency,
            interval=item.interval,
            end_date=_as_utc(item.end_date) if item.end_date else None,
        )

        for occurrence in pending:
            transaction = Transaction(
                user_id=current_user.id,
                account_id=item.account_id,
                category_id=item.category_id,
                recurring_transaction_id=item.id,
                amount=item.amount,
                type=item.type,
                description=item.name,
                notes=item.notes,
                transaction_date=occurrence,
            )
            db.add(transaction)
            db.flush()
            created_ids.append(transaction.id)

        if pending:
            item.last_run_date = pending[-1]
            item.next_run_date = next_occurrence(
                pending[-1], item.frequency, item.interval
            )
            if item.end_date and _as_utc(item.next_run_date) > _as_utc(item.end_date):
                item.is_active = False

    db.commit()

    return RecurringRunResult(
        generated=len(created_ids),
        transaction_ids=created_ids,
        message=(
            f"Se generaron {len(created_ids)} movimiento(s)"
            if created_ids
            else "No había movimientos pendientes"
        ),
    )


@router.get("/{recurring_id}", response_model=RecurringResponse)
def get_recurring(
    recurring_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = get_owned_or_404(
        db, RecurringTransaction, recurring_id, current_user.id, "Movimiento recurrente"
    )
    return _to_response(item)


@router.patch("/{recurring_id}", response_model=RecurringResponse)
def update_recurring(
    recurring_id: int,
    payload: RecurringUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = get_owned_or_404(
        db, RecurringTransaction, recurring_id, current_user.id, "Movimiento recurrente"
    )
    data = payload.model_dump(exclude_unset=True)

    if data.get("type") is not None:
        if data["type"] == TransactionType.transfer:
            raise bad_request("Las transferencias no se pueden programar como recurrentes")
        data["type"] = data["type"].value
    if data.get("frequency") is not None:
        data["frequency"] = data["frequency"].value

    new_type = data.get("type", item.type)
    _validate_refs(
        db,
        current_user.id,
        data.get("account_id", item.account_id),
        data.get("category_id", item.category_id),
        new_type,
    )

    end_date = data.get("end_date", item.end_date)
    start_date = data.get("start_date", item.start_date)
    if end_date and start_date and _as_utc(end_date) < _as_utc(start_date):
        raise bad_request("La fecha de fin no puede ser anterior al inicio")

    for field, value in data.items():
        setattr(item, field, value)

    # Reprogramar el inicio reinicia la cuenta regresiva.
    if "start_date" in data and "next_run_date" not in data:
        item.next_run_date = data["start_date"]

    db.commit()
    db.refresh(item)
    return _to_response(item)


@router.delete("/{recurring_id}", response_model=DeleteResult)
def delete_recurring(
    recurring_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina la plantilla; los movimientos ya generados se conservan."""
    item = get_owned_or_404(
        db, RecurringTransaction, recurring_id, current_user.id, "Movimiento recurrente"
    )

    db.query(Transaction).filter(
        Transaction.recurring_transaction_id == recurring_id
    ).update({"recurring_transaction_id": None}, synchronize_session=False)

    db.delete(item)
    db.commit()
    return DeleteResult(id=recurring_id, message="Movimiento recurrente eliminado")
