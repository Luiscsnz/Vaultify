from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.db.database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True)

    # Denormalizado desde la cuenta: evita un join en todos los reportes
    # y permite filtrar por usuario aunque la cuenta se archive.
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False, index=True)

    # Cuenta destino: sólo se usa cuando type == "transfer".
    to_account_id = Column(Integer, ForeignKey("accounts.id"))

    # Nulo en transferencias, obligatorio en ingresos y gastos.
    category_id = Column(Integer, ForeignKey("categories.id"))

    recurring_transaction_id = Column(
        Integer, ForeignKey("recurring_transactions.id", ondelete="SET NULL")
    )

    amount = Column(Numeric(12, 2), nullable=False)

    type = Column(String(20), nullable=False)

    description = Column(Text)

    notes = Column(Text)

    transaction_date = Column(
        DateTime(timezone=True),
        nullable=False,
        index=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        Index("ix_transactions_user_date", "user_id", "transaction_date"),
    )

    account = relationship(
        "Account",
        foreign_keys=[account_id],
        back_populates="transactions",
    )

    to_account = relationship("Account", foreign_keys=[to_account_id])

    category = relationship("Category", back_populates="transactions")

    user = relationship("User", back_populates="transactions")

    recurring_transaction = relationship(
        "RecurringTransaction", back_populates="transactions"
    )
