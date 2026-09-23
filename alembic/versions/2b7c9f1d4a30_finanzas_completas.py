"""Completa el modelo: recurrentes, transferencias y campos de gestión

Revision ID: 2b7c9f1d4a30
Revises: 10ebdc10caa4
Create Date: 2026-09-17

Resumen:
- Nueva tabla `recurring_transactions`.
- `transactions` gana user_id (desnormalizado), cuenta destino para
  transferencias, notas y vínculo con la plantilla recurrente.
- `category_id` de `transactions` pasa a opcional: una transferencia no
  tiene categoría.
- Banderas de archivado en cuentas, categorías y metas.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "2b7c9f1d4a30"
down_revision: Union[str, Sequence[str], None] = "10ebdc10caa4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # La tabla existía con un esquema previo incompatible (description /
    # next_execution, sin tipo ni intervalo) y sin filas, así que se
    # reemplaza en lugar de parchearla columna por columna.
    op.drop_table("recurring_transactions")

    op.create_table(
        "recurring_transactions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("account_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("frequency", sa.String(length=20), nullable=False),
        sa.Column("interval", sa.Integer(), server_default="1", nullable=False),
        sa.Column("start_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_run_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_run_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "is_active", sa.Boolean(), server_default=sa.true(), nullable=False
        ),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["account_id"], ["accounts.id"]),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_recurring_transactions_user_id",
        "recurring_transactions",
        ["user_id"],
    )
    op.create_index(
        "ix_recurring_transactions_next_run_date",
        "recurring_transactions",
        ["next_run_date"],
    )

    op.add_column(
        "accounts",
        sa.Column(
            "is_archived", sa.Boolean(), server_default=sa.false(), nullable=False
        ),
    )
    op.add_column(
        "categories",
        sa.Column(
            "is_archived", sa.Boolean(), server_default=sa.false(), nullable=False
        ),
    )

    op.add_column("goals", sa.Column("icon", sa.String(length=50), nullable=True))
    op.add_column("goals", sa.Column("color", sa.String(length=20), nullable=True))
    op.add_column(
        "goals",
        sa.Column(
            "is_archived", sa.Boolean(), server_default=sa.false(), nullable=False
        ),
    )
    op.add_column(
        "goals", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True)
    )

    op.add_column(
        "budgets", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.create_unique_constraint(
        "uq_budget_period", "budgets", ["user_id", "category_id", "month", "year"]
    )

    op.add_column("transactions", sa.Column("user_id", sa.Integer(), nullable=True))
    op.add_column(
        "transactions", sa.Column("to_account_id", sa.Integer(), nullable=True)
    )
    op.add_column("transactions", sa.Column("notes", sa.Text(), nullable=True))
    op.add_column(
        "transactions",
        sa.Column("recurring_transaction_id", sa.Integer(), nullable=True),
    )

    # El dueño se hereda de la cuenta antes de exigir la columna.
    op.execute(
        """
        UPDATE transactions
        SET user_id = accounts.user_id
        FROM accounts
        WHERE accounts.id = transactions.account_id
          AND transactions.user_id IS NULL
        """
    )
    op.alter_column("transactions", "user_id", nullable=False)

    op.alter_column(
        "transactions", "category_id", existing_type=sa.Integer(), nullable=True
    )

    op.create_foreign_key(
        "fk_transactions_user_id", "transactions", "users", ["user_id"], ["id"]
    )
    op.create_foreign_key(
        "fk_transactions_to_account_id",
        "transactions",
        "accounts",
        ["to_account_id"],
        ["id"],
    )
    op.create_foreign_key(
        "fk_transactions_recurring_id",
        "transactions",
        "recurring_transactions",
        ["recurring_transaction_id"],
        ["id"],
        ondelete="SET NULL",
    )

    op.create_index("ix_transactions_user_id", "transactions", ["user_id"])
    op.create_index("ix_transactions_account_id", "transactions", ["account_id"])
    op.create_index(
        "ix_transactions_transaction_date", "transactions", ["transaction_date"]
    )
    op.create_index(
        "ix_transactions_user_date", "transactions", ["user_id", "transaction_date"]
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("ix_transactions_user_date", table_name="transactions")
    op.drop_index("ix_transactions_transaction_date", table_name="transactions")
    op.drop_index("ix_transactions_account_id", table_name="transactions")
    op.drop_index("ix_transactions_user_id", table_name="transactions")

    op.drop_constraint("fk_transactions_recurring_id", "transactions", type_="foreignkey")
    op.drop_constraint("fk_transactions_to_account_id", "transactions", type_="foreignkey")
    op.drop_constraint("fk_transactions_user_id", "transactions", type_="foreignkey")

    # Las transferencias no tienen categoría: se eliminan antes de volver
    # a exigir la columna.
    op.execute("DELETE FROM transactions WHERE category_id IS NULL")
    op.alter_column(
        "transactions", "category_id", existing_type=sa.Integer(), nullable=False
    )

    op.drop_column("transactions", "recurring_transaction_id")
    op.drop_column("transactions", "notes")
    op.drop_column("transactions", "to_account_id")
    op.drop_column("transactions", "user_id")

    op.drop_constraint("uq_budget_period", "budgets", type_="unique")
    op.drop_column("budgets", "updated_at")

    op.drop_column("goals", "updated_at")
    op.drop_column("goals", "is_archived")
    op.drop_column("goals", "color")
    op.drop_column("goals", "icon")

    op.drop_column("categories", "is_archived")
    op.drop_column("accounts", "is_archived")

    op.drop_index(
        "ix_recurring_transactions_next_run_date", table_name="recurring_transactions"
    )
    op.drop_index(
        "ix_recurring_transactions_user_id", table_name="recurring_transactions"
    )
    op.drop_table("recurring_transactions")

    # Se restaura el esquema legacy que existía antes de esta revisión.
    op.create_table(
        "recurring_transactions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("account_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("frequency", sa.String(length=20), nullable=False),
        sa.Column("next_execution", sa.DateTime(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["account_id"], ["accounts.id"]),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
