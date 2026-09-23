from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.errors import conflict, get_owned_or_404
from app.db.database import get_db
from app.models.accounts import Account
from app.models.transactions import Transaction
from app.models.users import User
from app.schemas.account import AccountCreate, AccountResponse, AccountUpdate
from app.schemas.common import DeleteResult
from app.services.balances import balances_for

router = APIRouter(prefix="/api/accounts", tags=["Cuentas"])


def _to_response(account: Account, stats: dict | None) -> AccountResponse:
    data = AccountResponse.model_validate(account)
    data.balance = (stats or {}).get("balance", Decimal(account.initial_balance or 0))
    data.transaction_count = (stats or {}).get("count", 0)
    return data


@router.get("", response_model=list[AccountResponse])
def list_accounts(
    include_archived: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Account).filter(Account.user_id == current_user.id)
    if not include_archived:
        query = query.filter(Account.is_archived.is_(False))

    accounts = query.order_by(Account.is_archived, Account.name).all()
    stats = balances_for(db, current_user.id)
    return [_to_response(account, stats.get(account.id)) for account in accounts]


@router.post("", response_model=AccountResponse, status_code=status.HTTP_201_CREATED)
def create_account(
    payload: AccountCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    duplicated = (
        db.query(Account)
        .filter(Account.user_id == current_user.id, Account.name == payload.name)
        .first()
    )
    if duplicated:
        raise conflict(f"Ya tienes una cuenta llamada «{payload.name}»")

    account = Account(
        user_id=current_user.id,
        **payload.model_dump(exclude={"type"}),
        type=payload.type.value,
    )
    db.add(account)
    db.commit()
    db.refresh(account)

    return _to_response(account, {"balance": Decimal(account.initial_balance or 0), "count": 0})


@router.get("/{account_id}", response_model=AccountResponse)
def get_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = get_owned_or_404(db, Account, account_id, current_user.id, "Cuenta")
    stats = balances_for(db, current_user.id)
    return _to_response(account, stats.get(account.id))


@router.patch("/{account_id}", response_model=AccountResponse)
def update_account(
    account_id: int,
    payload: AccountUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = get_owned_or_404(db, Account, account_id, current_user.id, "Cuenta")
    data = payload.model_dump(exclude_unset=True)

    if "type" in data and data["type"] is not None:
        data["type"] = data["type"].value

    if "name" in data:
        duplicated = (
            db.query(Account)
            .filter(
                Account.user_id == current_user.id,
                Account.name == data["name"],
                Account.id != account_id,
            )
            .first()
        )
        if duplicated:
            raise conflict(f"Ya tienes una cuenta llamada «{data['name']}»")

    for field, value in data.items():
        setattr(account, field, value)

    db.commit()
    db.refresh(account)

    stats = balances_for(db, current_user.id)
    return _to_response(account, stats.get(account.id))


@router.delete("/{account_id}", response_model=DeleteResult)
def delete_account(
    account_id: int,
    force: bool = Query(
        default=False,
        description="Borra también los movimientos asociados a la cuenta",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = get_owned_or_404(db, Account, account_id, current_user.id, "Cuenta")

    linked = (
        db.query(Transaction)
        .filter(
            or_(
                Transaction.account_id == account_id,
                Transaction.to_account_id == account_id,
            )
        )
        .count()
    )

    if linked and not force:
        raise conflict(
            f"La cuenta tiene {linked} movimiento(s). Archívala o usa force=true "
            "para eliminarla junto con ellos."
        )

    if linked:
        db.query(Transaction).filter(
            or_(
                Transaction.account_id == account_id,
                Transaction.to_account_id == account_id,
            )
        ).delete(synchronize_session=False)

    db.delete(account)
    db.commit()

    return DeleteResult(id=account_id, message="Cuenta eliminada")
