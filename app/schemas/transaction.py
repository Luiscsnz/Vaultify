from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.enums import TransactionType


class TransactionBase(BaseModel):
    account_id: int
    type: TransactionType
    amount: Decimal = Field(gt=0, description="Siempre positivo; el tipo define el signo")
    transaction_date: datetime
    category_id: int | None = None
    to_account_id: int | None = None
    description: str | None = Field(default=None, max_length=255)
    notes: str | None = None


class TransactionCreate(TransactionBase):
    @model_validator(mode="after")
    def check_shape(self) -> "TransactionCreate":
        if self.type == TransactionType.transfer:
            if self.to_account_id is None:
                raise ValueError("Una transferencia necesita cuenta destino")
            if self.to_account_id == self.account_id:
                raise ValueError("La cuenta origen y destino deben ser distintas")
        else:
            if self.category_id is None:
                raise ValueError("Los ingresos y gastos necesitan categoría")
            if self.to_account_id is not None:
                raise ValueError("Sólo las transferencias tienen cuenta destino")
        return self


class TransactionUpdate(BaseModel):
    account_id: int | None = None
    type: TransactionType | None = None
    amount: Decimal | None = Field(default=None, gt=0)
    transaction_date: datetime | None = None
    category_id: int | None = None
    to_account_id: int | None = None
    description: str | None = Field(default=None, max_length=255)
    notes: str | None = None


class TransactionResponse(TransactionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    # Ver nota en AccountResponse.type: tolerante al leer, estricto al escribir.
    type: str
    recurring_transaction_id: int | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    # Desnormalizado para que la tabla del frontend no pida N+1 recursos.
    account_name: str | None = None
    to_account_name: str | None = None
    category_name: str | None = None
    category_color: str | None = None
    category_icon: str | None = None
