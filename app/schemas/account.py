from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.core.enums import AccountType


class AccountBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    type: AccountType = AccountType.bank
    initial_balance: Decimal = Decimal("0")
    currency: str = Field(default="COP", min_length=3, max_length=3)
    color: str | None = Field(default=None, max_length=20)
    icon: str | None = Field(default=None, max_length=50)


class AccountCreate(AccountBase):
    pass


class AccountUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    type: AccountType | None = None
    initial_balance: Decimal | None = None
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    color: str | None = Field(default=None, max_length=20)
    icon: str | None = Field(default=None, max_length=50)
    is_archived: bool | None = None


class AccountResponse(AccountBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    # Texto libre al leer: un valor legacy en la base no debe tumbar el
    # listado. La escritura sí valida contra AccountType.
    type: str
    is_archived: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None

    # Calculado: saldo inicial + ingresos - gastos +/- transferencias.
    balance: Decimal = Decimal("0")
    transaction_count: int = 0
