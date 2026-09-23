from decimal import Decimal

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.core.enums import TransactionType
from app.models.accounts import Account
from app.models.transactions import Transaction

ZERO = Decimal("0")


def account_movements(db: Session, user_id: int) -> dict[int, dict]:
    """Suma, por cuenta, el efecto neto de sus movimientos.

    Una transferencia resta en la cuenta origen (`account_id`) y suma en la
    destino (`to_account_id`), por eso se agregan en dos pasadas.
    """
    result: dict[int, dict] = {}

    outgoing = (
        db.query(
            Transaction.account_id.label("account_id"),
            func.coalesce(
                func.sum(
                    case(
                        (Transaction.type == TransactionType.income.value, Transaction.amount),
                        else_=-Transaction.amount,
                    )
                ),
                0,
            ).label("delta"),
            func.count(Transaction.id).label("count"),
        )
        .filter(Transaction.user_id == user_id)
        .group_by(Transaction.account_id)
        .all()
    )

    for row in outgoing:
        result[row.account_id] = {
            "delta": Decimal(row.delta or 0),
            "count": row.count,
        }

    incoming = (
        db.query(
            Transaction.to_account_id.label("account_id"),
            func.coalesce(func.sum(Transaction.amount), 0).label("delta"),
            func.count(Transaction.id).label("count"),
        )
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == TransactionType.transfer.value,
            Transaction.to_account_id.isnot(None),
        )
        .group_by(Transaction.to_account_id)
        .all()
    )

    for row in incoming:
        entry = result.setdefault(row.account_id, {"delta": ZERO, "count": 0})
        entry["delta"] += Decimal(row.delta or 0)
        entry["count"] += row.count

    return result


def balances_for(db: Session, user_id: int) -> dict[int, dict]:
    """Saldo actual y número de movimientos de cada cuenta del usuario."""
    movements = account_movements(db, user_id)
    accounts = db.query(Account).filter(Account.user_id == user_id).all()

    return {
        account.id: {
            "balance": Decimal(account.initial_balance or 0)
            + movements.get(account.id, {}).get("delta", ZERO),
            "count": movements.get(account.id, {}).get("count", 0),
        }
        for account in accounts
    }


def net_worth(db: Session, user_id: int, include_archived: bool = False) -> Decimal:
    balances = balances_for(db, user_id)
    query = db.query(Account.id).filter(Account.user_id == user_id)
    if not include_archived:
        query = query.filter(Account.is_archived.is_(False))
    visible = {row.id for row in query.all()}
    return sum(
        (data["balance"] for account_id, data in balances.items() if account_id in visible),
        ZERO,
    )
