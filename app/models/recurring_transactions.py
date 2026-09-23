from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.db.database import Base


class RecurringTransaction(Base):
    """Plantilla de movimiento que se repite en el tiempo.

    No mueve dinero por sí sola: `next_run_date` marca cuándo toca y el
    endpoint POST /api/recurring/run materializa las transacciones vencidas.
    """

    __tablename__ = "recurring_transactions"

    id = Column(Integer, primary_key=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)

    category_id = Column(Integer, ForeignKey("categories.id"))

    name = Column(String(100), nullable=False)

    amount = Column(Numeric(12, 2), nullable=False)

    type = Column(String(20), nullable=False)

    # daily | weekly | monthly | yearly
    frequency = Column(String(20), nullable=False)

    # Cada cuántos periodos: 2 + "weekly" = cada dos semanas.
    interval = Column(Integer, default=1, nullable=False)

    start_date = Column(DateTime(timezone=True), nullable=False)

    end_date = Column(DateTime(timezone=True))

    next_run_date = Column(DateTime(timezone=True), nullable=False, index=True)

    last_run_date = Column(DateTime(timezone=True))

    is_active = Column(Boolean, default=True, nullable=False)

    notes = Column(Text)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    user = relationship("User", back_populates="recurring_transactions")

    account = relationship("Account")

    category = relationship("Category")

    transactions = relationship(
        "Transaction", back_populates="recurring_transaction"
    )
