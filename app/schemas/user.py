from pydantic import BaseModel

class UserCreate(BaseModel):
    user_email: str
    user_password: str


class UserDelete(BaseModel):
    user_id: str
    user_password: str


class UserUpdate(BaseModel):
    user_id: int
    user_first_name: str
    user_last_name: str
    user_email: str
    user_password: str
    username: str
    currency: str
    timezone: str
    is_active: bool