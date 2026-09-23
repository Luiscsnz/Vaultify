from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    limit: int
    offset: int


class Message(BaseModel):
    message: str


class DeleteResult(BaseModel):
    id: int
    deleted: bool = True
    message: str = "Registro eliminado"


class Period(BaseModel):
    """Mes calendario usado por presupuestos y reportes."""

    month: int = Field(ge=1, le=12)
    year: int = Field(ge=1970, le=2200)
