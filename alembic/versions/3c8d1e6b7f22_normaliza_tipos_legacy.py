"""Normaliza los valores de `type` escritos antes de validar el dominio

Revision ID: 3c8d1e6b7f22
Revises: 2b7c9f1d4a30
Create Date: 2026-09-17

La API guardaba `type` como texto libre, así que quedaron valores en
español ('Personal' en una categoría, 'Ahorros' en una cuenta) que no
corresponden a ningún tipo del modelo y rompen los reportes. Aquí se
traducen a los valores del dominio.
"""
from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "3c8d1e6b7f22"
down_revision: Union[str, Sequence[str], None] = "2b7c9f1d4a30"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

ACCOUNT_TYPES = {
    "efectivo": "cash",
    "caja": "cash",
    "banco": "bank",
    "bancaria": "bank",
    "corriente": "bank",
    "cuenta corriente": "bank",
    "ahorro": "savings",
    "ahorros": "savings",
    "cuenta de ahorros": "savings",
    "tarjeta": "credit_card",
    "tarjeta de credito": "credit_card",
    "tarjeta de crédito": "credit_card",
    "credito": "credit_card",
    "inversion": "investment",
    "inversión": "investment",
    "inversiones": "investment",
}

CATEGORY_TYPES = {
    "ingreso": "income",
    "ingresos": "income",
    "gasto": "expense",
    "gastos": "expense",
    "egreso": "expense",
    "egresos": "expense",
}

TRANSACTION_TYPES = {
    "ingreso": "income",
    "ingresos": "income",
    "gasto": "expense",
    "gastos": "expense",
    "egreso": "expense",
    "egresos": "expense",
    "transferencia": "transfer",
}


def _remap(table: str, mapping: dict[str, str], fallback: str) -> None:
    for legacy, canonical in mapping.items():
        op.execute(
            f"UPDATE {table} SET type = '{canonical}' WHERE lower(type) = '{legacy}'"
        )

    # Lo que siga fuera del dominio va al valor más conservador.
    allowed = sorted(set(mapping.values()) | {fallback})
    in_list = ", ".join(f"'{value}'" for value in allowed)
    op.execute(
        f"UPDATE {table} SET type = '{fallback}' WHERE type NOT IN ({in_list})"
    )


def upgrade() -> None:
    """Upgrade schema."""
    _remap("accounts", ACCOUNT_TYPES, "other")
    _remap("categories", CATEGORY_TYPES, "expense")
    _remap("transactions", TRANSACTION_TYPES, "expense")


def downgrade() -> None:
    """Downgrade schema."""
    # Los valores originales eran texto libre sin registro previo: no hay
    # forma de reconstruirlos, así que la normalización no se revierte.
    pass
