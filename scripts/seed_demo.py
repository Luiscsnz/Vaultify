"""Puebla la base con datos de ejemplo para ver la aplicación con contenido.

Uso:
    python scripts/seed_demo.py                 # crea los datos
    python scripts/seed_demo.py --limpiar       # borra sólo lo que creó

Todo lo que crea lleva el prefijo definido en PREFIX, así que --limpiar no
toca los datos propios.
"""
import argparse
import random
import sys
from pathlib import Path
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

# Permite ejecutarlo como `python scripts/seed_demo.py` desde la raíz.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db.database import SessionLocal
from app.models.accounts import Account
from app.models.budgets import Budget
from app.models.categories import Category
from app.models.goals import Goal
from app.models.recurring_transactions import RecurringTransaction
from app.models.transactions import Transaction
from app.models.users import User
from app.services.seed import seed_default_categories

PREFIX = "[demo] "

ACCOUNTS = [
    {"name": "Nequi", "type": "bank", "initial_balance": "1200000", "color": "#2a78d6", "icon": "smartphone"},
    {"name": "Davivienda Ahorros", "type": "savings", "initial_balance": "8500000", "color": "#1baf7a", "icon": "piggy-bank"},
    {"name": "Efectivo", "type": "cash", "initial_balance": "300000", "color": "#eda100", "icon": "banknote"},
    {"name": "Tarjeta Visa", "type": "credit_card", "initial_balance": "0", "color": "#e34948", "icon": "credit-card"},
]

EXPENSES = [
    ("Alimentación", (180000, 420000), ["Mercado", "Almuerzo", "Domicilio"]),
    ("Transporte", (40000, 160000), ["Gasolina", "Taxi", "Transporte público"]),
    ("Vivienda", (1400000, 1400000), ["Arriendo"]),
    ("Servicios", (90000, 260000), ["Energía", "Agua", "Internet"]),
    ("Salud", (60000, 300000), ["Farmacia", "Consulta médica"]),
    ("Entretenimiento", (30000, 180000), ["Cine", "Concierto", "Streaming"]),
    ("Compras", (80000, 500000), ["Ropa", "Tecnología", "Hogar"]),
    ("Suscripciones", (18000, 45000), ["Netflix", "Spotify", "Almacenamiento"]),
]

INCOMES = [
    ("Salario", (4200000, 4200000), ["Nómina"]),
    ("Freelance", (400000, 1800000), ["Proyecto web", "Asesoría"]),
]


def get_user(db: Session) -> User:
    user = db.query(User).order_by(User.id).first()
    if user is None:
        raise SystemExit("No hay usuarios en la base. Crea uno antes de sembrar datos.")
    return user


def clean(db: Session, user: User) -> None:
    accounts = db.query(Account).filter(
        Account.user_id == user.id, Account.name.like(f"{PREFIX}%")
    ).all()
    account_ids = [account.id for account in accounts]

    if account_ids:
        db.query(Transaction).filter(Transaction.account_id.in_(account_ids)).delete(
            synchronize_session=False
        )
        db.query(Transaction).filter(Transaction.to_account_id.in_(account_ids)).delete(
            synchronize_session=False
        )
        db.query(RecurringTransaction).filter(
            RecurringTransaction.account_id.in_(account_ids)
        ).delete(synchronize_session=False)
        for account in accounts:
            db.delete(account)

    for model in (Goal,):
        db.query(model).filter(
            model.user_id == user.id, model.name.like(f"{PREFIX}%")
        ).delete(synchronize_session=False)

    db.commit()
    print(f"Se eliminaron los datos con prefijo «{PREFIX.strip()}»")


def seed(db: Session, user: User) -> None:
    random.seed(7)
    now = datetime.now(timezone.utc)

    seed_default_categories(db, user.id)
    categories = {
        (category.name, category.type): category
        for category in db.query(Category).filter(Category.user_id == user.id).all()
    }

    accounts = []
    for spec in ACCOUNTS:
        account = Account(
            user_id=user.id,
            name=f"{PREFIX}{spec['name']}",
            type=spec["type"],
            initial_balance=Decimal(spec["initial_balance"]),
            currency=user.currency or "COP",
            color=spec["color"],
            icon=spec["icon"],
        )
        db.add(account)
        accounts.append(account)
    db.commit()
    for account in accounts:
        db.refresh(account)

    created = 0
    # Seis meses de historial para que los gráficos tengan forma.
    for months_ago in range(5, -1, -1):
        month_start = (now.replace(day=1) - timedelta(days=months_ago * 30)).replace(day=1)

        for name, (low, high), concepts in INCOMES:
            category = categories.get((name, "income"))
            if not category:
                continue
            times = 1 if name == "Salario" else random.randint(0, 2)
            for _ in range(times):
                db.add(
                    Transaction(
                        user_id=user.id,
                        account_id=accounts[0].id,
                        category_id=category.id,
                        amount=Decimal(random.randint(low, high)),
                        type="income",
                        description=random.choice(concepts),
                        transaction_date=month_start + timedelta(days=random.randint(0, 27)),
                    )
                )
                created += 1

        for name, (low, high), concepts in EXPENSES:
            category = categories.get((name, "expense"))
            if not category:
                continue
            times = 1 if name in {"Vivienda", "Suscripciones"} else random.randint(1, 4)
            for _ in range(times):
                db.add(
                    Transaction(
                        user_id=user.id,
                        account_id=random.choice(accounts[:3]).id,
                        category_id=category.id,
                        amount=Decimal(random.randint(low, high)),
                        type="expense",
                        description=random.choice(concepts),
                        transaction_date=month_start + timedelta(days=random.randint(0, 27)),
                    )
                )
                created += 1

        # Una transferencia mensual a la cuenta de ahorros.
        db.add(
            Transaction(
                user_id=user.id,
                account_id=accounts[0].id,
                to_account_id=accounts[1].id,
                amount=Decimal(random.randint(300000, 900000)),
                type="transfer",
                description="Traslado a ahorros",
                transaction_date=month_start + timedelta(days=25),
            )
        )
        created += 1

    # Presupuestos del mes en curso.
    for name, (low, high), _ in EXPENSES[:6]:
        category = categories.get((name, "expense"))
        if not category:
            continue
        existing = (
            db.query(Budget)
            .filter(
                Budget.user_id == user.id,
                Budget.category_id == category.id,
                Budget.month == now.month,
                Budget.year == now.year,
            )
            .first()
        )
        if existing:
            continue
        db.add(
            Budget(
                user_id=user.id,
                category_id=category.id,
                month=now.month,
                year=now.year,
                amount=Decimal(int(high * 1.15)),
            )
        )

    goals = [
        ("Fondo de emergencia", "12000000", "4800000", 300, "#4a3aa7", "shield" ),
        ("Viaje a Europa", "18000000", "5200000", 420, "#e87ba4", "plane"),
        ("Portátil nuevo", "6500000", "6500000", 60, "#1baf7a", "laptop"),
    ]
    for name, target, current, days, color, icon in goals:
        db.add(
            Goal(
                user_id=user.id,
                name=f"{PREFIX}{name}",
                target_amount=Decimal(target),
                current_amount=Decimal(current),
                target_date=now + timedelta(days=days),
                color=color,
                icon=icon,
            )
        )

    recurring = [
        ("Arriendo", "1400000", "expense", "Vivienda", "monthly"),
        ("Netflix", "44900", "expense", "Suscripciones", "monthly"),
        ("Nómina", "4200000", "income", "Salario", "monthly"),
    ]
    for name, amount, type_, category_name, frequency in recurring:
        category = categories.get((category_name, "income" if type_ == "income" else "expense"))
        if not category:
            continue
        next_run = (now.replace(day=1) + timedelta(days=32)).replace(day=min(now.day, 28))
        db.add(
            RecurringTransaction(
                user_id=user.id,
                account_id=accounts[0].id,
                category_id=category.id,
                name=name,
                amount=Decimal(amount),
                type=type_,
                frequency=frequency,
                interval=1,
                start_date=now - timedelta(days=60),
                next_run_date=next_run,
                is_active=True,
            )
        )

    db.commit()
    print(f"Creados: {len(accounts)} cuentas, {created} movimientos, "
          f"{len(goals)} metas y {len(recurring)} recurrentes")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limpiar", action="store_true", help="Borra los datos de ejemplo")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        user = get_user(db)
        if args.limpiar:
            clean(db, user)
        else:
            seed(db, user)
    finally:
        db.close()


if __name__ == "__main__":
    main()
