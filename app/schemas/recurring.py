from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.enums import Frequency, TransactionType


class RecurringBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    account_id: int
    category_id: int | None = None
    amount: Decimal = Field(gt=0)
    type: TransactionType = TransactionType.expense
    frequency: Frequency = Frequency.monthly
    interval: int = Field(default=1, ge=1, le=365)
    start_date: datetime
    end_date: datetime | None = None
    notes: str | None = None


class RecurringCreate(RecurringBase):
    @model_validator(mode="after")
    def check_shape(self) -> "RecurringCreate":
        if self.type == TransactionType.transfer:
            raise ValueError("Las transferencias no se pueden programar como recurrentes")
        if self.category_id is None:
            raise ValueError("Un movimiento recurrente necesita categoría")
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("La fecha de fin no puede ser anterior al inicio")
        return self


class RecurringUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    account_id: int | None = None
    category_id: int | None = None
    amount: Decimal | None = Field(default=None, gt=0)
    type: TransactionType | None = None
    frequency: Frequency | None = None
    interval: int | None = Field(default=None, ge=1, le=365)
    start_date: datetime | None = None
    end_date: datetime | None = None
    next_run_date: datetime | None = None
    is_active: bool | None = None
    notes: str | None = None


class RecurringResponse(RecurringBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    # Ver nota en AccountResponse.type: tolerante al leer, estricto al escribir.
    type: str
    frequency: str
    next_run_date: datetime
    last_run_date: datetime | None = None
    is_active: bool = True
    created_at: datetime | None = None
    updated_at: datetime | None = None

    account_name: str | None = None
    category_name: str | None = None
    category_color: str | None = None
    category_icon: str | None = None
    is_due: bool = False


class RecurringRunResult(BaseModel):
    generated: int
    transaction_ids: list[int]
    message: str
