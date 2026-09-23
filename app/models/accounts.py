from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import relationship

from app.db.database import Base


class Account(Base):
    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    name = Column(String(100), nullable=False)

    type = Column(String(30), nullable=False)

    initial_balance = Column(Numeric(12, 2), default=0, nullable=False)

    currency = Column(String(3), default="COP", nullable=False)

    color = Column(String(20))
    icon = Column(String(50))

    is_archived = Column(Boolean, default=False, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    user = relationship("User", back_populates="accounts")

    transactions = relationship(
        "Transaction",
        primaryjoin="Account.id == Transaction.account_id",
        back_populates="account",
        cascade="all, delete-orphan",
    )
