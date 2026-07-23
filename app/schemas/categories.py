from pydantic import BaseModel
from typing import Optional


class CategoryCreate(BaseModel):
    user_id: int
    name: str
    type: str
    parent_id: Optional[int] = None
    
    
class CategoryDelete(BaseModel):
    category_id: int
    
    
class CategoryUpdate(BaseModel):
    category_id: int
    name: str
    type: str
    