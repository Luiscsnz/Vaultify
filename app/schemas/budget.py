from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BudgetBase(BaseModel):
    category_id: int
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=1970, le=2200)
    amount: Decimal = Field(gt=0)


class BudgetCreate(BudgetBase):
    pass


class BudgetUpdate(BaseModel):
    category_id: int | None = None
    month: int | None = Field(default=None, ge=1, le=12)
    year: int | None = Field(default=None, ge=1970, le=2200)
    amount: Decimal | None = Field(default=None, gt=0)


class BudgetResponse(BudgetBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None

    category_name: str | None = None
    category_color: str | None = None
    category_icon: str | None = None

    # Ejecución del periodo.
    spent: Decimal = Decimal("0")
    remaining: Decimal = Decimal("0")
    progress: float = 0.0
