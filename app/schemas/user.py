from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserBase(BaseModel):
    email: EmailStr
    username: str | None = Field(default=None, max_length=50)
    first_name: str | None = Field(default=None, max_length=80)
    last_name: str | None = Field(default=None, max_length=80)
    currency: str = Field(default="COP", min_length=3, max_length=3)
    timezone: str = Field(default="America/Bogota", max_length=64)


class UserCreate(UserBase):
    # El hashing llegará junto con el login; por ahora se guarda tal cual.
    password: str = Field(min_length=6, max_length=128)


class UserUpdate(BaseModel):
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=6, max_length=128)
    username: str | None = Field(default=None, max_length=50)
    first_name: str | None = Field(default=None, max_length=80)
    last_name: str | None = Field(default=None, max_length=80)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    timezone: str | None = Field(default=None, max_length=64)
    is_active: bool | None = None


class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool | None = True
    created_at: datetime | None = None
    updated_at: datetime | None = None
