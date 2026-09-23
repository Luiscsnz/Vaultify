from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
)
from sqlalchemy.orm import relationship

from app.db.database import Base


class Goal(Base):
    __tablename__ = "goals"

    id = Column(Integer, primary_key=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    name = Column(String(100), nullable=False)

    target_amount = Column(Numeric(12, 2), nullable=False)

    current_amount = Column(Numeric(12, 2), default=0)

    # Columna heredada de la primera migración (Numeric(1,0), sin precisión
    # útil). El porcentaje real se calcula al leer: ver GoalResponse.progress.
    progress = Column(Numeric(1, 0), default=0)

    target_date = Column(DateTime(timezone=True))

    icon = Column(String(50))

    color = Column(String(20))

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

    user = relationship("User", back_populates="goals")
