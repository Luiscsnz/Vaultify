from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class GoalBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    target_amount: Decimal = Field(gt=0)
    current_amount: Decimal = Decimal("0")
    target_date: datetime | None = None
    icon: str | None = Field(default=None, max_length=50)
    color: str | None = Field(default=None, max_length=20)


class GoalCreate(GoalBase):
    pass


class GoalUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    target_amount: Decimal | None = Field(default=None, gt=0)
    current_amount: Decimal | None = Field(default=None, ge=0)
    target_date: datetime | None = None
    icon: str | None = Field(default=None, max_length=50)
    color: str | None = Field(default=None, max_length=20)
    is_archived: bool | None = None


class GoalContribution(BaseModel):
    """Aporte (positivo) o retiro (negativo) sobre el monto acumulado."""

    amount: Decimal = Field(description="Positivo aporta, negativo retira")


class GoalResponse(GoalBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    is_archived: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None

    progress: float = 0.0
    remaining: Decimal = Decimal("0")
    is_completed: bool = False
    days_left: int | None = None
